interface ProfilePhoto {
  path: string;
  alt: string;
  width: number;
  height: number;
  crop?: {
    aspectRatio: string;
    objectPosition: string;
    zoom?: number;
  };
}

export const profile = {
  name: "Shyam Sundar",
  givenName: "Shyam",
  familyName: "Sundar",
  publicationName: "Shyam Sundar Saravanan",
  position: "Computer Science Ph.D. Candidate",
  affiliation: "Missouri University of Science and Technology",
  affiliationUrl: "https://www.mst.edu/",
  photo: {
    path: "images/shyam-sundar-portrait.webp",
    alt: "Portrait of Shyam Sundar in a navy suit",
    width: 853,
    height: 1844,
    crop: { aspectRatio: "6 / 7", objectPosition: "58% 24.5%", zoom: 1.5 },
  } as ProfilePhoto | undefined,
  introduction: [
    "I am a Ph.D. candidate in Computer Science at Missouri University of Science and Technology. My research focuses on continuous-time generative modeling, particularly flow matching, with applications to anomaly detection and learning under distribution shift.",
    "I am interested in developing mathematically grounded and computationally efficient machine learning methods."
  ],
  biography: [
    {
      id: "research-background",
      title: "Research and academic background",
      paragraphs: [
        "I am a Ph.D. candidate in computer science at Missouri University of Science and Technology, where I work in the W2C Laboratory. My doctoral research uses continuous-time generative models to study time-series anomaly detection. I am interested in how the structure of learned dynamics affects what a model can detect and how much computation it needs at inference time.",
        "I earned my M.S. in computer science at Missouri S&T, where I worked in the SAINT Laboratory. My master’s research combined time-series imaging with cycle-consistent generative adversarial networks for unsupervised anomaly detection. I earned my B.E. in electronics and communication engineering from MNM Jain Engineering College, Anna University.",
      ],
    },
    {
      id: "teaching-experience",
      title: "Teaching and technical experience",
      paragraphs: [
        "As a graduate teaching assistant at Missouri S&T, I teach MATLAB programming and lead labs in numerical computation and data visualization. I develop course assignments and assessments and help students debug their programs.",
        "Before my doctoral research, I worked on data engineering at Blend360 and interned in data science at App Orchid. I built data pipelines at Blend360 and worked on extracting information from documents with computer vision at App Orchid.",
      ],
    },
  ],
  interests: [
    "Flow matching and generative modeling",
    "Time-series anomaly detection",
    "Out-of-distribution (OOD) detection",
    "Computationally efficient and reliable learning",
    "Foundation models",
    "Explainable AI (XAI)",
  ],
  socialLinks: [
    { label: "Google Scholar", url: "https://scholar.google.com/citations?user=qYXDhTEAAAAJ&hl=en" },
    { label: "alphaXiv", url: "https://www.alphaxiv.org/@shyam-sundar-saravanan" },
    { label: "GitHub", url: "https://github.com/shyam1998" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/shyam-sundar-saravanan/" },
  ],
  contact: { email: { localPart: "shyam.sk1998", domain: "gmail.com" } },
  cv: {
    pdfPath: "cv/shyam-sundar-cv.pdf" as "cv/shyam-sundar-cv.pdf" | undefined,
    achievements: [] as string[],
    education: [
      {
        title: "Ph.D. in Computer Science",
        institution: "Missouri University of Science and Technology",
        period: "Expected May 2027",
      },
      {
        title: "M.S. in Computer Science",
        institution: "Missouri University of Science and Technology",
        period: "May 2023",
      },
      {
        title: "B.E. in Electronics and Communication Engineering",
        institution: "MNM Jain Engineering College, Anna University",
        period: "Nov 2019",
      },
    ],
    research: [
      {
        title: "Graduate Student Researcher",
        institution: "W2C Laboratory, Missouri University of Science and Technology",
        period: "Jan 2024 – present",
        detail: "Continuous-time generative modeling and flow matching for time-series anomaly detection.",
      },
      {
        title: "Master’s Researcher",
        institution: "SAINT Laboratory, Missouri University of Science and Technology",
        period: "Jan 2021 – Dec 2022",
        detail: "Time-series imaging and cycle-consistent generative adversarial networks for anomaly detection.",
      },
    ],
    teaching: [
      {
        title: "Graduate Teaching Assistant",
        institution: "Missouri University of Science and Technology",
        period: "Jan 2024 – present",
        detail: "MATLAB programming lectures and labs, course assessments, and student support.",
      },
    ],
    employment: [
      { title: "Data Engineer Associate", institution: "Blend360, LLC", period: "Jan – Jun 2023" },
      { title: "Data Science Intern", institution: "App Orchid Inc.", period: "Jan – Jun 2022" },
    ],
    expertise: [
      { area: "Machine learning", skills: "PyTorch, generative models, anomaly detection, representation learning" },
      { area: "Scientific computing", skills: "Python, MATLAB, NumPy, Matplotlib, CUDA, MPI" },
      { area: "Data engineering", skills: "SQL, PySpark, Databricks, Snowflake" },
    ],
  },
};
