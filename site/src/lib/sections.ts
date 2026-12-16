import type { Icon } from "@phosphor-icons/react";
import {
  Atom,
  BracketsCurly,
  Brain,
  Check,
  Code,
  Compass,
  Cube,
  Database,
  Graph,
  Layout,
  Lightning,
  Package,
  PlugsConnected,
  Shield,
  Stack,
  Terminal,
  TreeStructure,
  Triangle,
} from "@phosphor-icons/react";

export type SectionGroupId = "frontend" | "engineering" | "product";

export const SECTION_GROUPS: { id: SectionGroupId; label: string }[] = [
  { id: "frontend", label: "База фронтенда" },
  { id: "engineering", label: "Инженерия" },
  { id: "product", label: "Архитектура и продукт" },
];

export type Section = {
  id: string;
  label: string;
  /** Короткое имя для узкого сайдбара; страница и карточка используют label. */
  shortLabel?: string;
  group: SectionGroupId;
  icon: Icon;
};

/**
 * Единый реестр разделов.
 * Порядок массива — единственный источник правды для главной страницы,
 * сайдбара и мобильной навигации.
 */
export const sections: Section[] = [
  {
    id: "javascript",
    label: "JavaScript",
    group: "frontend",
    icon: Code,
  },
  {
    id: "algorithms",
    label: "Алгоритмы",
    shortLabel: "Алгоритмы",
    group: "engineering",
    icon: Graph,
  },
  {
    id: "typescript",
    label: "TypeScript",
    group: "frontend",
    icon: BracketsCurly,
  },
  {
    id: "html-css",
    label: "Браузер и UI",
    group: "frontend",
    icon: Layout,
  },
  {
    id: "react",
    label: "React",
    group: "frontend",
    icon: Atom,
  },
  {
    id: "nextjs",
    label: "Next.js",
    group: "frontend",
    icon: Triangle,
  },
  {
    id: "vue",
    label: "Vue",
    group: "frontend",
    icon: Cube,
  },
  {
    id: "nuxt",
    label: "Nuxt",
    group: "frontend",
    icon: Stack,
  },
  {
    id: "api-communication",
    label: "API",
    group: "engineering",
    icon: PlugsConnected,
  },
  {
    id: "nodejs",
    label: "Node.js",
    group: "engineering",
    icon: Terminal,
  },
  {
    id: "postgres",
    label: "PostgreSQL",
    group: "engineering",
    icon: Database,
  },
  {
    id: "build-and-deployment",
    label: "Инфраструктура",
    group: "engineering",
    icon: Package,
  },
  {
    id: "testing",
    label: "Тестирование",
    group: "engineering",
    icon: Check,
  },
  {
    id: "performance",
    label: "Производительность",
    group: "product",
    icon: Lightning,
  },
  {
    id: "security",
    label: "Безопасность",
    group: "product",
    icon: Shield,
  },
  {
    id: "ai",
    label: "AI и LLM",
    group: "product",
    icon: Brain,
  },
  {
    id: "architecture",
    label: "Системный дизайн",
    group: "product",
    icon: TreeStructure,
  },
  {
    id: "product-engineering",
    label: "Продуктовая инженерия",
    shortLabel: "Продукт-инженерия",
    group: "product",
    icon: Compass,
  },
];

/**
 * Единственный источник правды для списка разделов.
 * Используется в content collections, интервью и JSON-индексах.
 */
export const ALL_SECTION_IDS = sections.map((section) => section.id);
