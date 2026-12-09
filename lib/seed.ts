// Shared seed data for Dashboard + Editor
export type Paragraph = {
  id: number; source: string; target: string;
  translated: boolean; autoTranslated: boolean;
};
export type Chapter = {
  id: number; name: string; paragraphs: Paragraph[];
  sourceFull?: string; targetFull?: string; mode?: string;
};
export type Project = {
  id: number; name: string; author: string; status: string;
  createdAt: string; updatedAt: string; chapters: Chapter[];
};

export const SEED_PROJECTS: Project[] = [
  {
    id: 1, name: '活着 · To Live', author: '余华', status: 'draft',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    chapters: [{
      id: 1, name: '第一章',
      paragraphs: [
        { id: 0, source: '我比现在年轻十岁的时候，获得了一个游手好闲的职业，去乡间收集民间歌谣。', target: '', translated: false, autoTranslated: false },
        { id: 1, source: '那年的夏天，我整日游荡在田野和村庄之间。', target: '', translated: false, autoTranslated: false },
        { id: 2, source: '黄昏来临的时候，我遇到了一个老人。', target: '', translated: false, autoTranslated: false }
      ]
    }]
  },
  {
    id: 2, name: '三体 · The Three-Body Problem', author: '刘慈欣', status: 'draft',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    chapters: [{
      id: 1, name: 'Chapter 1',
      paragraphs: [
        { id: 0, source: '汪淼的眼睛睁开的时候，他发现自己躺在一片草地上。', target: '', translated: false, autoTranslated: false },
        { id: 1, source: '天空的颜色很奇怪，是那种他从未见过的紫红色。', target: '', translated: false, autoTranslated: false }
      ]
    }]
  },
  {
    id: 3, name: '红楼梦', author: '曹雪芹', status: 'draft',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    chapters: [{
      id: 1, name: '第一回',
      paragraphs: [
        { id: 0, source: '甄士隐梦幻识通灵 贾雨村风尘怀闺秀', target: '', translated: false, autoTranslated: false },
        { id: 1, source: '此开卷第一回也。作者自云：因曾历过一番梦幻之后，故将真事隐去。', target: '', translated: false, autoTranslated: false }
      ]
    }]
  }
];

const STORAGE_KEY_PROJECTS = 'ntp_projects';

export function loadProjects(): Project[] {
  if (typeof window === 'undefined') return SEED_PROJECTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) { /* ignore */ }
  // Fallback: seed
  localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(SEED_PROJECTS));
  return SEED_PROJECTS;
}

export function saveProjects(projects: Project[]) {
  localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
}
