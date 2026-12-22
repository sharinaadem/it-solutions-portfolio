export const site = {
  name: "Sharina Adem",
  tagline: "IT solutions for business, on web, desktop and mobile.",
  description:
    "Sharina Adem builds business systems for web, desktop and mobile. See selected work, skills and contact details.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://sharinaadem.dev",
  email: "ademsharina@gmail.com",
  links: [
    { label: "GitHub", href: "https://github.com/sharinaadem" },
    { label: "Facebook", href: "https://www.facebook.com/sharinaadem" },
  ],
  // Put a PDF in /public and write its name here, for example "/sharina-adem-cv.pdf".
  // The link appears under Contact by itself.
  cv: null as string | null,
};

export const services = [
  // "at" is how far along the pen line each drawing is finished (0 to 1).
  { name: "Web", detail: "Business systems and portals", at: 0.256 },
  { name: "Desktop", detail: "Office tools and forms", at: 0.494 },
  { name: "Mobile", detail: "Apps connected to your system", at: 0.681 },
  { name: "Data", detail: "Databases and analysis", at: 0.985 },
];

export const skills = [
  { name: "HTML", icon: "html5" },
  { name: "CSS", icon: "css3" },
  { name: "JavaScript", icon: "javascript" },
  { name: "Vue", icon: "vuejs" },
  { name: "Next.js", icon: "nextjs" },
  { name: "NestJS", icon: "nestjs" },
  { name: "ASP.NET", icon: "dotnetcore" },
  { name: "Laravel", icon: "laravel" },
  { name: "C#", icon: "csharp" },
  { name: "Kotlin", icon: "kotlin" },
  { name: "Java", icon: "java" },
  { name: "Python", icon: "python" },
  { name: "PostgreSQL", icon: "postgresql" },
  { name: "MySQL", icon: "mysql" },
  { name: "MariaDB", icon: "mariadb" },
];

export const background = [
  { title: "BS Information Technology", place: "Caraga State University" },
  { title: "WorldSkills Philippines", place: "Caraga Region, 2026" },
  { title: "AI and Data Science", place: "GCI World, 2026" },
];
