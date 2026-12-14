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

export type Section = {
  id: string;
  label: string;
  /** Короткое имя для узкого сайдбара; страница и карточка используют label. */
  shortLabel?: string;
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
    icon: Code,
  },
  {
    id: "algorithms",
    label: "Алгоритмы",
    shortLabel: "Алгоритмы",
    icon: Graph,
  },
  {
    id: "typescript",
    label: "TypeScript",
    icon: BracketsCurly,
  },
  {
    id: "html-css",
    label: "Браузер и UI",
    icon: Layout,
  },
  {
    id: "react",
    label: "React",
    icon: Atom,
  },
  {
    id: "nextjs",
    label: "Next.js",
    icon: Triangle,
  },
  {
    id: "vue",
    label: "Vue",
    icon: Cube,
  },
  {
    id: "nuxt",
    label: "Nuxt",
    icon: Stack,
  },
  {
    id: "api-communication",
    label: "API",
    icon: PlugsConnected,
  },
  {
    id: "nodejs",
    label: "Node.js",
    icon: Terminal,
  },
  {
    id: "postgres",
    label: "Postgres",
    icon: Database,
  },
  {
    id: "build-and-deployment",
    label: "Инфраструктура",
    icon: Package,
  },
  {
    id: "testing",
    label: "Тестирование",
    icon: Check,
  },
  {
    id: "performance",
    label: "Производительность",
    icon: Lightning,
  },
  {
    id: "security",
    label: "Безопасность",
    icon: Shield,
  },
  {
    id: "ai",
    label: "AI и LLM",
    icon: Brain,
  },
  {
    id: "architecture",
    label: "Системный дизайн",
    icon: TreeStructure,
  },
  {
    id: "product-engineering",
    label: "Продуктовая инженерия",
    shortLabel: "Продукт-инженерия",
    icon: Compass,
  },
];

/**
 * Единственный источник правды для списка разделов.
 * Используется в content collections, интервью и JSON-индексах.
 */
export const ALL_SECTION_IDS = sections.map((section) => section.id);
