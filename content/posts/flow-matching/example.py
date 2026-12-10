"""Train a 2-D conditional flow matching model and sample its ODE on CPU."""

import argparse
import json
import math
from pathlib import Path

import torch
from torch import nn

MODE_DISTANCE = 1.8
TARGET_STD = 0.45


def sample_target(count, generator=None):
    points = TARGET_STD * torch.randn(count, 2, generator=generator)
    sign = 2 * torch.randint(0, 2, (count,), generator=generator) - 1
    points[:, 0] += MODE_DISTANCE * sign
    return points


def matching_loss(model, count, generator=None):
    x0 = torch.randn(count, 2, generator=generator)
    x1 = sample_target(count, generator)
    t = torch.rand(count, 1, generator=generator)
    xt = (1 - t) * x0 + t * x1
    prediction = model(torch.cat((xt, t), dim=1))
    return (prediction - (x1 - x0)).square().sum(dim=1).mean()


@torch.inference_mode()
def sample_euler(model, x0, steps):
    h = 1 / steps
    x = x0.clone()
    for step in range(steps):
        t = x.new_full((len(x), 1), step * h)
        x = x + h * model(torch.cat((x, t), dim=1))
    return x


def statistics(points, reference):
    # Wasserstein-1 on each one-dimensional projection pairs sorted samples.
    angles = torch.arange(32) * (math.pi / 32)
    directions = torch.stack((angles.cos(), angles.sin()))
    projected = (points @ directions).sort(dim=0).values
    projected_reference = (reference @ directions).sort(dim=0).values
    return {
        "mean": points.mean(dim=0).tolist(),
        "variance": points.var(dim=0, correction=0).tolist(),
        "rightModeFraction": (points[:, 0] >= 0).float().mean().item(),
        "gapFraction": (points[:, 0].abs() < 0.5).float().mean().item(),
        "slicedW1": (projected - projected_reference).abs().mean().item(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--iterations", type=int, default=2500)
    parser.add_argument("--output", type=Path, help="Write metrics and plotted samples as JSON")
    args = parser.parse_args()
    if args.iterations < 1:
        parser.error("--iterations must be positive")

    torch.set_num_threads(1)
    torch.manual_seed(7)
    model = nn.Sequential(
        nn.Linear(3, 128), nn.SiLU(),
        nn.Linear(128, 128), nn.SiLU(),
        nn.Linear(128, 128), nn.SiLU(),
        nn.Linear(128, 2),
    )
    optimizer = torch.optim.Adam(model.parameters(), lr=0.002)
    for _ in range(args.iterations):
        optimizer.zero_grad(set_to_none=True)
        loss = matching_loss(model, count=512)
        loss.backward()
        optimizer.step()

    model.eval()
    evaluation = torch.Generator().manual_seed(314)
    count = 4096
    with torch.inference_mode():
        held_out_loss = matching_loss(model, count, evaluation).item()
        noise = torch.randn(count, 2, generator=evaluation)
        reference = sample_target(count, evaluation)
        independent_target = sample_target(count, evaluation)
        generated = {steps: sample_euler(model, noise, steps) for steps in (1, 8, 32, 128)}

    metrics = {
        "torchVersion": torch.__version__,
        "iterations": args.iterations,
        "evaluationCount": count,
        "heldOutLoss": held_out_loss,
        "target": statistics(independent_target, reference),
        "euler": {str(steps): statistics(points, reference) for steps, points in generated.items()},
    }
    print(json.dumps(metrics, indent=2))
    if args.output:
        # Plot a fixed prefix of each draw. Use every point for the metrics above.
        plot_sets = {"target": reference, "oneStep": generated[1], "thirtyTwoSteps": generated[32]}
        plots = {
            name: [[round(x, 4), round(y, 4)] for x, y in points[:320].tolist()]
            for name, points in plot_sets.items()
        }
        args.output.write_text(json.dumps({**metrics, "plots": plots}, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
