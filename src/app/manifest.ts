import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StudyVerse",
    short_name: "StudyVerse",
    description: "Textbooks, notes, tests and revision for 11th Class, Punjab Board.",
    id: "/",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f3f4fa",
    theme_color: "#4b3fd1",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Continue reading", url: "/continue" },
      { name: "Focus mode", url: "/focus" },
      { name: "New test", url: "/quizzes?new=1" },
    ],
  };
}
