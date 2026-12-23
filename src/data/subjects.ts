import type { Subject } from "@/types";

export const SUBJECTS: Subject[] = [
  { id: "civ", name: "Civics", nameUr: "شہریت", color: "#2456d6", icon: "landmark", order: 0 },
  { id: "ilm", name: "Education", nameUr: "علم التعلیم", color: "#8d45d1", icon: "graduation-cap", order: 1 },
  { id: "tar", name: "Translation of Holy Quran", nameUr: "ترجمۃ القرآن المجید", color: "#0b8a5c", icon: "book-open-text", order: 2 },
  { id: "eng", name: "English", nameUr: "انگریزی", color: "#e0650f", icon: "languages", order: 3 },
  { id: "isl", name: "Islamic Education (Compulsory)", nameUr: "اسلامیات لازمی", color: "#94690f", icon: "moon-star", order: 4 },
  { id: "urd", name: "Urdu", nameUr: "اردو", color: "#d63864", icon: "pen-line", order: 5 },
  { id: "ele", name: "Islamic Studies (Elective)", nameUr: "اسلامیات اختیاری", color: "#0d8f9b", icon: "library-big", order: 6 },
];

export const CUSTOM_COLORS = ["#4b3fd1", "#2456d6", "#0d8f9b", "#0b8a5c", "#94690f", "#e0650f", "#d63864", "#8d45d1", "#52607a"];
