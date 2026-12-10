import type { Element, Root } from "hast";

// Keep wide article content scrollable without making the whole page overflow.
export function rehypeArticle() {
  return (tree: Root) => {
    function visit(parent: Pick<Root, "children">) {
      parent.children = parent.children.map((child) => {
        if ("children" in child) visit(child);
        if (child.type !== "element") return child;

        const isTable = child.tagName === "table";
        const classes = child.properties.className;
        const isEquation = Array.isArray(classes) && classes.includes("katex-display");
        if (!isTable && !isEquation) return child;

        const wrapper: Element = {
          type: "element",
          tagName: "div",
          properties: {
            className: ["article-scroll", isTable ? "article-scroll--table" : "article-scroll--math"],
            tabIndex: 0,
            role: "region",
            ariaLabel: isTable ? "Scrollable table" : "Display equation",
          },
          children: [child],
        };
        return wrapper;
      });
    }
    visit(tree);
  };
}
