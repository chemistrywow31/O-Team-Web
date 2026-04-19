export interface TeamSourceMeta {
  originalName?: string;
  gitUrl?: string;
  localPath?: string;
}

export interface Team {
  _id: string;
  name: string;
  slug: string;
  source: "zip" | "git" | "local" | "demo";
  sourceMeta: TeamSourceMeta;
  fsPath: string;
  claudeMdPreview: string;
  agentCount: number;
  entrySkill: string | null;
  createdAt: Date;
  updatedAt: Date;
}
