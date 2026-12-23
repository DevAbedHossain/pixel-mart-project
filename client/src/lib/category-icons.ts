import { BookOpen, Code2, Component, Image as ImageIcon, LayoutTemplate, Layers, PenTool, Presentation, type LucideIcon } from "lucide-react";

/** One icon per category slug, shared by the home strip and the About page. */
const ICONS: Record<string, LucideIcon> = {
  "website-templates": LayoutTemplate,
  "ui-kits": Component,
  "source-code": Code2,
  graphics: ImageIcon,
  illustrations: PenTool,
  "e-books": BookOpen,
  "presentation-templates": Presentation,
};

export const categoryIcon = (slug: string): LucideIcon => ICONS[slug] ?? Layers;
