import {
  BarChart3, BookMarked, BookOpen, Brain, CalendarDays, ClipboardCheck, ClipboardList, CloudCog, Database, DatabaseBackup, FileQuestion, FileText, Gauge, History, LayoutDashboard,
  Layers, Library, ListChecks, ListTree, MessageSquareText, NotebookPen, Printer, Settings, SquarePen, Star, TextQuote, Timer, Trophy, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "My Library", href: "/library", icon: Library },
      { label: "Continue Reading", href: "/continue", icon: BookOpen },
      { label: "Bookmarks", href: "/bookmarks", icon: BookMarked },
      { label: "Recently Opened", href: "/recent", icon: History },
    ],
  },
  {
    group: "Study Material",
    items: [
      { label: "Chapters", href: "/chapters", icon: ListTree },
      { label: "Exercises", href: "/exercises", icon: SquarePen },
      { label: "Important Questions", href: "/questions/important", icon: Star },
      { label: "Short Questions", href: "/questions/short", icon: MessageSquareText },
      { label: "Long Questions", href: "/questions/long", icon: TextQuote },
      { label: "MCQs", href: "/questions/mcqs", icon: ListChecks },
      { label: "Past Papers", href: "/past-papers", icon: FileText },
      { label: "Question Bank", href: "/questions/all", icon: Database },
      { label: "Paper Generator", href: "/papers", icon: Printer },
    ],
  },
  {
    group: "Learning Tools",
    items: [
      { label: "My Notes", href: "/notes", icon: NotebookPen },
      { label: "Flashcards", href: "/flashcards", icon: Layers },
      { label: "Tests & Quizzes", href: "/quizzes", icon: FileQuestion },
      { label: "Revision Center", href: "/revision", icon: Brain },
      { label: "Study Planner", href: "/planner", icon: CalendarDays },
      { label: "Focus Mode", href: "/focus", icon: Timer },
    ],
  },
  {
    group: "Performance",
    items: [
      { label: "Study Analytics", href: "/analytics", icon: BarChart3 },
      { label: "Test Results", href: "/results", icon: Trophy },
      { label: "Progress Tracking", href: "/progress", icon: Gauge },
    ],
  },
  {
    group: "Management",
    items: [
      { label: "Manage Books", href: "/manage", icon: ClipboardList },
      { label: "Settings", href: "/settings", icon: Settings },
      { label: "Account & Sync", href: "/account", icon: CloudCog },
      { label: "Data Backup", href: "/settings/backup", icon: DatabaseBackup },
    ],
  },
];

export const MOBILE_NAV: NavItem[] = [NAV[0].items[0], NAV[0].items[1], { label: "Tests & Quizzes", href: "/quizzes", icon: ClipboardCheck }, NAV[2].items[4]];

export const ALL_ROUTES = [...NAV.flatMap((g) => g.items.map((i) => i.href)), "/profile", "/questions/all", "/book", "/reader", "/quizzes/take", "/results/view"];

