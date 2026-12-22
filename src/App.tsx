import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Scale,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  X,
  RotateCcw,
  Download,
  ExternalLink,
  Megaphone,
  Menu,
  BarChart3,
  Table as TableIcon,
  Layers,
  TrendingUp,
  TrendingDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  FileText,
  Globe,
  Mail,
  Phone,
  MapPin,
  Info,
  Sparkles,
  Copy,
  SlidersHorizontal,
  Newspaper,
  ArrowDownRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  LabelList,
  AreaChart,
  Area
} from 'recharts';

/* ============================================================================
   1. TYPESCRIPT DATA INTERFACES
   ============================================================================ */

export type ContentType = 'account' | 'post' | 'url';

export interface ContentBlock {
  id: string;
  platform: 'YouTube' | 'X / Twitter' | 'Instagram' | 'Facebook' | 'Telegram' | 'Reddit';
  contentType: ContentType;
  reportedDate: string; // ISO YYYY-MM-DD
  legislation: string[]; // Distinct provisions e.g. ["Section 69A"], ["Section 69", "Section 79"]
  state: string | null;
  title: string; // Account / Post / URL identifier
  description: string;
  sourceLabel: string;
  sourceUrl: string;
  contentUrl?: string;
  issueCategory: string;
  keywords: string[];
  isJournalistOrNewsMedia: boolean; // Explicit press/newsroom classification tag
}

export interface GlobalFilters {
  platform: string; // "All Platforms" or platform name
  legislation: string; // "All Legislation" or distinct provision
  datePreset: 'All years' | '2026' | '2025' | '2024' | '2023' | '2022' | '2021' | 'Custom';
  customFrom: string;
  customTo: string;
}

export interface TableLocalFilters {
  search: string;
  contentType: 'all' | ContentType;
  legislation: string;
  fromDate: string;
  toDate: string;
  journalistsOnly: boolean;
}

type SortField =
  | 'reportedDate'
  | 'platform'
  | 'title'
  | 'sourceLabel'
  | 'state'
  | 'contentType';

/* ============================================================================
   2. CONSTANTS, DESIGN TOKENS & GEOGRAPHIC DATA
   ============================================================================ */

const PLATFORMS: ContentBlock['platform'][] = [
  'YouTube',
  'X / Twitter',
  'Instagram',
  'Facebook',
  'Telegram',
  'Reddit'
];

const PLATFORM_BADGE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  'YouTube': { bg: '#E6D6D4', text: '#8C1D18', border: '#CCAFA9' },
  'X / Twitter': { bg: '#D6D8DC', text: '#1F242B', border: '#B5B8BF' },
  'Instagram': { bg: '#E3D5DF', text: '#7A1F5C', border: '#C7B0C0' },
  'Facebook': { bg: '#D2DCE8', text: '#16457A', border: '#AEBFCF' },
  'Telegram': { bg: '#D1DFE6', text: '#14536E', border: '#ADC2CC' },
  'Reddit': { bg: '#E6D8D0', text: '#8C3110', border: '#CCB3A6' }
};

const LEGISLATIONS: string[] = [
  'Section 69',
  'Section 69A',
  'Section 79',
  'IT Rules, 2021',
  'BNS',
  'Other'
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'from', 'this', 'under', 'over', 'into',
  'citing', 'related', 'posts', 'pages', 'multiple', 'specific', 'allegedly',
  'grounds', 'indian', 'india', 'order', 'issued', 'about', 'against', 'their',
  'which', 'have', 'been', 'were', 'also', 'more', 'some', 'such', 'than'
]);

interface StateGeoItem {
  name: string;
  coords: [number, number][];
}

// High-detail fallback [longitude, latitude] polygons for Indian States & UTs
// Used instantaneously while official GeoJSON loads or if offline
const INDIA_STATES_GEO: StateGeoItem[] = [
  { name: 'Ladakh', coords: [[74.9,36.8],[76.1,36.1],[77.8,35.6],[79.1,34.8],[79.5,33.7],[78.8,32.7],[77.4,32.8],[76.3,33.3],[75.4,34.4],[74.3,35.4]] },
  { name: 'Jammu & Kashmir', coords: [[73.6,34.9],[74.6,35.3],[75.4,34.4],[76.3,33.3],[75.9,32.5],[74.9,32.4],[74.0,33.1],[73.6,34.1]] },
  { name: 'Himachal Pradesh', coords: [[75.8,32.4],[76.8,33.0],[78.0,32.6],[79.0,31.9],[78.5,31.0],[77.4,30.5],[76.4,31.1],[75.6,31.8]] },
  { name: 'Punjab', coords: [[73.9,30.1],[74.5,31.4],[75.1,32.3],[75.9,32.3],[76.7,30.7],[76.2,30.1],[74.9,29.8],[73.9,30.0]] },
  { name: 'Uttarakhand', coords: [[77.6,30.9],[78.6,31.4],[80.1,30.8],[81.0,30.1],[80.2,28.9],[79.1,29.1],[78.0,29.6],[77.6,30.2]] },
  { name: 'Haryana', coords: [[74.5,29.8],[76.1,30.3],[77.2,30.5],[77.6,29.9],[77.4,28.0],[76.5,27.8],[75.6,28.2],[74.5,29.2]] },
  { name: 'Delhi', coords: [[76.84,28.88],[77.35,28.88],[77.35,28.41],[76.84,28.41]] },
  { name: 'Rajasthan', coords: [[69.5,27.0],[70.4,28.3],[72.4,29.2],[73.9,30.0],[75.3,29.3],[76.5,28.0],[77.9,26.9],[77.2,25.5],[76.6,24.4],[74.5,23.2],[73.2,24.0],[71.5,24.6],[70.1,25.4]] },
  { name: 'Uttar Pradesh', coords: [[77.5,30.2],[78.5,29.3],[80.2,28.8],[82.0,28.0],[84.0,27.4],[84.6,25.8],[83.3,24.1],[82.4,24.5],[80.9,25.1],[79.1,25.3],[78.1,24.4],[77.8,26.6],[77.3,28.4]] },
  { name: 'Bihar', coords: [[83.9,27.4],[85.8,26.8],[87.9,26.5],[88.1,25.4],[87.1,24.8],[85.2,24.4],[83.6,24.5],[83.9,25.8]] },
  { name: 'Sikkim', coords: [[88.0,28.1],[88.9,28.0],[88.9,27.1],[88.0,27.2]] },
  { name: 'Arunachal Pradesh', coords: [[91.6,27.8],[93.3,28.6],[95.8,29.3],[97.3,28.2],[96.4,27.2],[94.5,27.1],[92.5,26.9],[91.7,27.2]] },
  { name: 'Assam', coords: [[89.8,26.7],[91.7,26.9],[94.2,27.4],[95.8,27.8],[96.0,27.2],[94.3,26.3],[93.0,25.3],[92.6,24.5],[90.9,25.2],[89.9,25.9]] },
  { name: 'Nagaland', coords: [[93.6,26.1],[95.2,26.9],[95.2,25.4],[93.7,25.3]] },
  { name: 'Manipur', coords: [[93.1,25.5],[94.7,25.4],[94.5,23.9],[93.1,24.1]] },
  { name: 'Mizoram', coords: [[92.3,24.2],[93.3,24.0],[93.2,22.0],[92.4,22.2]] },
  { name: 'Tripura', coords: [[91.2,24.4],[92.3,24.4],[92.2,23.0],[91.3,23.1]] },
  { name: 'Meghalaya', coords: [[90.0,25.9],[92.5,25.9],[92.4,25.1],[90.1,25.2]] },
  { name: 'West Bengal', coords: [[88.0,27.2],[89.8,26.7],[89.1,26.0],[88.5,25.6],[88.9,24.6],[88.9,22.1],[88.0,21.6],[87.1,21.8],[86.6,22.5],[87.0,23.6],[87.8,24.8],[88.1,26.1]] },
  { name: 'Jharkhand', coords: [[83.5,24.5],[85.5,24.6],[87.6,24.9],[87.5,23.7],[86.7,22.4],[85.3,22.0],[83.5,22.8]] },
  { name: 'Odisha', coords: [[83.4,22.4],[85.4,22.0],[87.2,21.8],[86.9,20.3],[85.5,19.6],[84.6,18.9],[82.4,17.9],[81.8,18.6],[82.5,20.8]] },
  { name: 'Chhattisgarh', coords: [[81.1,23.8],[83.5,23.8],[83.4,21.6],[82.2,19.4],[81.5,18.0],[80.3,18.8],[80.7,21.9]] },
  { name: 'Madhya Pradesh', coords: [[74.4,23.2],[76.6,24.4],[77.8,26.6],[79.1,25.3],[81.2,24.8],[82.6,24.1],[81.2,22.4],[80.6,21.6],[77.8,21.3],[75.5,21.5],[74.3,22.1]] },
  { name: 'Gujarat', coords: [[68.5,23.6],[70.2,24.3],[71.6,24.6],[72.8,24.5],[74.3,23.3],[73.9,21.5],[73.0,20.2],[72.6,21.7],[71.2,20.7],[69.4,21.6],[68.9,22.5],[70.4,22.9],[68.5,23.1]] },
  { name: 'Maharashtra', coords: [[72.8,20.2],[74.3,21.7],[76.5,21.4],[78.8,21.5],[80.7,21.4],[80.3,18.8],[78.4,18.8],[77.4,17.8],[75.8,17.0],[74.2,15.8],[73.3,16.9],[72.8,18.9]] },
  { name: 'Goa', coords: [[73.7,15.8],[74.3,15.7],[74.2,14.9],[73.8,15.0]] },
  { name: 'Telangana', coords: [[77.5,19.6],[79.6,19.3],[80.9,18.0],[80.1,16.8],[78.6,16.0],[77.4,16.2],[77.3,17.9]] },
  { name: 'Andhra Pradesh', coords: [[77.0,15.9],[78.7,16.1],[80.4,16.9],[81.5,17.6],[84.6,19.0],[83.2,17.5],[82.2,16.4],[80.2,15.0],[80.1,13.6],[78.4,13.0],[77.0,14.0]] },
  { name: 'Karnataka', coords: [[74.1,15.8],[76.0,17.2],[77.4,17.8],[77.4,15.7],[78.3,13.2],[77.4,11.8],[76.0,12.0],[74.9,12.8],[74.2,14.6]] },
  { name: 'Kerala', coords: [[74.9,12.8],[75.8,11.9],[76.6,10.8],[77.2,9.4],[77.1,8.3],[76.4,9.1],[75.8,10.6],[75.2,11.8]] },
  { name: 'Tamil Nadu', coords: [[77.5,13.4],[80.3,13.4],[79.9,11.5],[79.8,10.2],[78.9,9.2],[77.6,8.1],[77.1,8.6],[77.0,10.1],[76.5,11.4]] },
  { name: 'Andaman & Nicobar Islands', coords: [[92.6,13.5],[93.1,13.3],[92.9,11.5],[92.5,11.7]] }
];

// Normalize state/UT names coming from external GeoJSON files to match our dataset
function normalizeGeoStateName(raw: string): string {
  const s = (raw || '').trim();
  const map: Record<string, string> = {
    'Jammu and Kashmir': 'Jammu & Kashmir',
    'NCT of Delhi': 'Delhi',
    'Andaman and Nicobar': 'Andaman & Nicobar Islands',
    'Andaman & Nicobar': 'Andaman & Nicobar Islands',
    'Andaman and Nicobar Island': 'Andaman & Nicobar Islands',
    'Orissa': 'Odisha',
    'Uttaranchal': 'Uttarakhand',
    'Arunachal Pradesh': 'Arunachal Pradesh',
    'Dadra and Nagar Haveli and Daman and Diu': 'Gujarat',
    'Dadra and Nagar Haveli': 'Gujarat',
    'Daman and Diu': 'Gujarat'
  };
  return map[s] || s;
}

/* ============================================================================
   3. ILLUSTRATIVE DATASET SERVICE (DETERMINISTIC, API-READY)
   ============================================================================ */

function buildIllustrativeDataset(): ContentBlock[] {
  // Deterministic pseudo-random generator so counts & distributions stay consistent
  let seed = 42026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  // Year distribution (Total 789 unique documented records across 2021–2026, with 278 in 2026)
  const yearCounts: Record<string, number> = {
    '2021': 42,
    '2022': 87,
    '2023': 56,
    '2024': 128,
    '2025': 198,
    '2026': 278
  };

  // Weighted platform distribution
  const weightedPlatforms: ContentBlock['platform'][] = [
    ...Array(27).fill('YouTube'),
    ...Array(24).fill('X / Twitter'),
    ...Array(20).fill('Instagram'),
    ...Array(16).fill('Facebook'),
    ...Array(8).fill('Telegram'),
    ...Array(5).fill('Reddit')
  ];

  // Weighted content types (~22.5% account, ~71.5% post, ~6% url)
  const weightedTypes: ContentType[] = [
    ...Array(23).fill('account'),
    ...Array(71).fill('post'),
    ...Array(6).fill('url')
  ];

  // Weighted distinct legislation sets (Section 69 & Section 69A kept strictly separate;
  // some records cite two provisions to validate unique-ID aggregation)
  const weightedLegislation: string[][] = [
    ...Array(31).fill(['Section 69A']),
    ...Array(16).fill(['Section 69']),
    ...Array(20).fill(['Section 79']),
    ...Array(13).fill(['IT Rules, 2021']),
    ...Array(8).fill(['BNS']),
    ...Array(6).fill(['Other']),
    ...Array(4).fill(['Section 69A', 'IT Rules, 2021']),
    ...Array(2).fill(['Section 79', 'BNS'])
  ];

  const weightedStates: string[] = [
    ...Array(18).fill('West Bengal'),
    ...Array(15).fill('Delhi'),
    ...Array(13).fill('Maharashtra'),
    ...Array(12).fill('Uttar Pradesh'),
    ...Array(9).fill('Karnataka'),
    ...Array(8).fill('Tamil Nadu'),
    ...Array(6).fill('Punjab'),
    ...Array(5).fill('Gujarat'),
    ...Array(5).fill('Jammu & Kashmir'),
    ...Array(4).fill('Rajasthan'),
    ...Array(4).fill('Bihar'),
    ...Array(4).fill('Telangana'),
    ...Array(3).fill('Kerala'),
    ...Array(3).fill('Assam'),
    ...Array(3).fill('Madhya Pradesh'),
    ...Array(3).fill('Haryana'),
    ...Array(2).fill('Odisha'),
    ...Array(2).fill('Manipur'),
    ...Array(2).fill('Andhra Pradesh'),
    ...Array(2).fill('Jharkhand'),
    ...Array(1).fill('Chhattisgarh'),
    ...Array(1).fill('Uttarakhand'),
    ...Array(1).fill('Himachal Pradesh'),
    ...Array(1).fill('Tripura'),
    ...Array(1).fill('Goa')
  ];

  const stateKeywords: Record<string, string[]> = {
    'West Bengal': [
      'Annapurna Bhandar', 'restricted', 'BJP', 'public order', 'protest',
      'government', 'blocked', 'takedown', 'election commission', 'police',
      'notice', 'posts', 'social media', 'accounts', 'content',
      'Facebook', 'Section 69A', 'local law', 'journalist', 'legal order',
      'election', 'news', 'platform', 'blocking', 'request',
      'commission', 'issued', 'withheld', 'reports', 'online', 'URL'
    ],
    'Delhi': [
      'MeitY Order', 'restricted', 'protest', 'public order', 'Section 69A',
      'government', 'blocked', 'takedown', 'Parliament', 'journalist',
      'notice', 'posts', 'social media', 'accounts', 'safe harbour',
      'digital rights', 'fact check', 'local law', 'legal order', 'news',
      'platform', 'withheld', 'issued', 'reports', 'online', 'URL'
    ],
    'Maharashtra': [
      'Mumbai Cyber Cell', 'restricted', 'defamation', 'IT Rules', 'blocked',
      'takedown', 'notice', 'social media', 'protest', 'satire',
      'police', 'posts', 'accounts', 'municipal', 'grievance',
      'local law', 'legal order', 'news', 'platform', 'withheld', 'reports'
    ],
    'Uttar Pradesh': [
      'Police Notice', 'restricted', 'public order', 'blocked', 'takedown',
      'social media', 'misinformation', 'BNS Notice', 'posts', 'accounts',
      'government', 'civic drive', 'regional video', 'local law', 'legal order',
      'news', 'platform', 'withheld', 'reports', 'online'
    ],
    'Karnataka': [
      'Bengaluru Cyber', 'restricted', 'safe harbour', 'defamation', 'blocked',
      'takedown', 'Reddit Thread', 'notice', 'social media', 'intermediary',
      'posts', 'accounts', 'tech policy', 'local law', 'legal order',
      'news', 'platform', 'withheld', 'reports'
    ],
    'Tamil Nadu': [
      'Regional News', 'restricted', 'livestream', 'IT Rules', 'blocked',
      'takedown', 'notice', 'social media', 'compliance', 'public order',
      'channel withheld', 'posts', 'accounts', 'local law', 'legal order',
      'news', 'platform', 'reports'
    ],
    'Punjab': [
      'Farm Protest', 'restricted', 'Section 69A', 'account withheld', 'blocked',
      'takedown', 'journalist', 'notice', 'public order', 'social media',
      'broadcast channel', 'posts', 'accounts', 'local law', 'legal order',
      'news', 'platform', 'reports'
    ],
    'Jammu & Kashmir': [
      'Security Advisory', 'restricted', 'news portal', 'geo-blocked', 'Section 69A',
      'takedown', 'journalist', 'notice', 'internet', 'channel withheld',
      'posts', 'accounts', 'local law', 'legal order', 'platform', 'reports'
    ]
  };

  const defaultKeywords = [
    'public order', 'restricted', 'blocked', 'takedown', 'notice',
    'social media', 'government', 'police', 'posts', 'accounts',
    'local law', 'legal order', 'compliance', 'protest', 'news',
    'platform', 'withheld', 'reports', 'online'
  ];

  const issueCatalog = [
    {
      category: 'Takedown Notices to Digital Rights & News Outlets',
      desc: 'Coordinated removal demands targeting public-interest reporting, policy analysis, and independent digital newsrooms.'
    },
    {
      category: 'Expedited State Police Cyber Cell Removal Orders',
      desc: 'Short-window takedown notices issued by district police cyber units citing local law and public tranquility.'
    },
    {
      category: 'Intermediary Compliance & Safe Harbour Sweeps',
      desc: 'Platform-wide content restrictions tied to IT Rules compliance advisories and Section 79 safe harbour warnings.'
    },
    {
      category: 'Civic Protest & Assembly Coverage Restrictions',
      desc: 'Geo-blocking and post removals affecting eyewitness documentation, livestreams, and regional civic demonstrations.'
    },
    {
      category: 'Electoral & Synthetic Media Blocking Directives',
      desc: 'Rapid content blocks targeting unverified campaign clips, edited political speeches, and regional bulletins.'
    }
  ];

  const records: ContentBlock[] = [];
  let seq = 1;

  // Curated top records for crisp, realistic first-page display
  const curated: Omit<ContentBlock, 'id'>[] = [
    {
      platform: 'YouTube',
      contentType: 'url',
      reportedDate: '2026-12-12',
      legislation: ['Section 69A'],
      state: 'West Bengal',
      title: 'youtube.com/watch?v=wb-civic-2026',
      description: 'Blocking of multiple YouTube video URLs covering Annapurna Bhandar scheme debates and regional civic protests citing public order.',
      sourceLabel: 'MeitY Order (No. 142/2026)',
      sourceUrl: 'https://freespeech.sflc.in/content-block',
      contentUrl: 'https://youtube.com/watch?v=wb-civic-2026',
      issueCategory: 'Civic Protest & Assembly Coverage Restrictions',
      keywords: ['Annapurna Bhandar', 'Protest', 'Government', 'Blocked', 'Public Order'],
      isJournalistOrNewsMedia: false
    },
    {
      platform: 'X / Twitter',
      contentType: 'account',
      reportedDate: '2026-11-28',
      legislation: ['Section 79', 'BNS'],
      state: 'Delhi',
      title: '@civic_watchdog_in',
      description: 'Takedown notice issued to digital rights commentary account sharing public-interest analysis on intermediary compliance orders.',
      sourceLabel: 'Notice under Section 79(3)(b)',
      sourceUrl: 'https://freespeech.sflc.in/content-block',
      contentUrl: 'https://x.com/civic_watchdog_in',
      issueCategory: 'Takedown Notices to Digital Rights & News Outlets',
      keywords: ['Digital Rights', 'Notice', 'Safe Harbour', 'Restricted', 'Social Media'],
      isJournalistOrNewsMedia: true
    },
    {
      platform: 'Instagram',
      contentType: 'post',
      reportedDate: '2026-11-22',
      legislation: ['IT Rules, 2021'],
      state: 'West Bengal',
      title: 'instagram.com/p/C9xWBNotice26',
      description: 'Removal of carousel posts and reels discussing Election Commission notices and BJP state rally coverage under intermediary guidelines.',
      sourceLabel: 'IT Rules, 2021 – Rule 4',
      sourceUrl: 'https://freespeech.sflc.in/content-block',
      contentUrl: 'https://instagram.com/p/C9xWBNotice26',
      issueCategory: 'Electoral & Synthetic Media Blocking Directives',
      keywords: ['Election Commission', 'BJP', 'Notice', 'Restricted', 'Content'],
      isJournalistOrNewsMedia: false
    },
    {
      platform: 'Facebook',
      contentType: 'post',
      reportedDate: '2026-11-18',
      legislation: ['BNS'],
      state: 'West Bengal',
      title: 'fb.com/groups/bengal-civic-forum',
      description: 'Blocking of community pages and discussion posts on the grounds of maintaining public order following state police cyber notice.',
      sourceLabel: 'Content Block (State Police)',
      sourceUrl: 'https://freespeech.sflc.in/content-block',
      contentUrl: 'https://facebook.com/groups/bengal-civic-forum',
      issueCategory: 'Expedited State Police Cyber Cell Removal Orders',
      keywords: ['Police', 'Public Order', 'Blocked', 'Social Media', 'Government'],
      isJournalistOrNewsMedia: false
    },
    {
      platform: 'YouTube',
      contentType: 'account',
      reportedDate: '2026-11-14',
      legislation: ['Section 69'],
      state: 'Maharashtra',
      title: '@RegionalPulseNewsIN',
      description: 'Channel withholding order issued under Section 69 citing alleged misinformation and unverified regional broadcast segments.',
      sourceLabel: 'MeitY Order (No. 119/2026)',
      sourceUrl: 'https://freespeech.sflc.in/content-block',
      contentUrl: 'https://youtube.com/@RegionalPulseNewsIN',
      issueCategory: 'Takedown Notices to Digital Rights & News Outlets',
      keywords: ['Notice', 'Restricted', 'Social Media', 'Blocked', 'Journalist'],
      isJournalistOrNewsMedia: true
    }
  ];

  curated.forEach((c) => {
    records.push({ id: `FST-${String(seq++).padStart(4, '0')}`, ...c });
  });

  // Populate remaining records to match exact yearly totals
  Object.entries(yearCounts).forEach(([year, target]) => {
    const existingForYear = records.filter((r) => r.reportedDate.startsWith(year)).length;
    const toCreate = Math.max(0, target - existingForYear);

    for (let i = 0; i < toCreate; i++) {
      const monthNum = year === '2026'
        ? Math.min(12, Math.max(1, Math.floor(rand() * 12) + 1))
        : Math.floor(rand() * 12) + 1;
      const maxDay = monthNum === 2 ? 28 : [4, 6, 9, 11].includes(monthNum) ? 30 : 31;
      const dayNum = year === '2026' && monthNum === 12
        ? Math.min(16, Math.floor(rand() * 16) + 1)
        : Math.floor(rand() * maxDay) + 1;

      const reportedDate = `${year}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const platform = pick(weightedPlatforms);
      const contentType = pick(weightedTypes);
      const legislation = pick(weightedLegislation);
      const st = pick(weightedStates);
      const issue = pick(issueCatalog);
      const kwPool = stateKeywords[st] || defaultKeywords;
      // Pick 5-6 distinct keywords heavily biased toward the top items in the state's pool
      // so natural power-law keyword frequency emerges cleanly
      const kwSet = new Set<string>();
      for (let k = 0; k < 6; k++) {
        const idx = Math.floor(Math.pow(rand(), 1.9) * kwPool.length);
        kwSet.add(kwPool[Math.min(kwPool.length - 1, idx)]);
      }

      const orderNo = Math.floor(10 + rand() * 185);
      const primaryLaw = legislation[0];
      const sourceLabel =
        primaryLaw === 'Section 69A'
          ? `MeitY Order (No. ${orderNo}/${year})`
          : primaryLaw === 'Section 69'
          ? `Section 69 Directive (${orderNo}/${year})`
          : primaryLaw === 'Section 79'
          ? `Notice under Section 79(3)(b)`
          : primaryLaw === 'IT Rules, 2021'
          ? `IT Rules, 2021 – Compliance Notice`
          : primaryLaw === 'BNS'
          ? `State Police Cyber Notice (BNS)`
          : `Intermediary Disclosure #${orderNo}`;

      const handlePrefix =
        contentType === 'account'
          ? '@' + st.toLowerCase().replace(/[^a-z]/g, '').slice(0, 6) + '_voice_' + orderNo
          : contentType === 'post'
          ? `${platform.toLowerCase().replace(/[^a-z]/g, '')}.com/post/${year}-${orderNo}`
          : `https://news-portal-${orderNo}.in/article/${year}`;

      const kwList = Array.from(kwSet);
      const isJournalistOrNewsMedia =
        issue.category === 'Takedown Notices to Digital Rights & News Outlets' ||
        contentType === 'url' ||
        kwList.some((k) =>
          ['journalist', 'news portal', 'broadcast channel', 'regional news'].includes(
            k.toLowerCase()
          )
        );

      const description = `${
        contentType === 'account'
          ? isJournalistOrNewsMedia
            ? 'Withholding of journalist or news media account'
            : 'Withholding of user account'
          : contentType === 'url'
          ? 'ISP and platform-level news URL block'
          : isJournalistOrNewsMedia
          ? 'Removal of newsroom or journalist report post'
          : 'Removal of specific social media post'
      } in ${st} under ${legislation.join(' & ')}. ${issue.desc}`;

      records.push({
        id: `FST-${String(seq++).padStart(4, '0')}`,
        platform,
        contentType,
        reportedDate,
        legislation,
        state: st,
        title: handlePrefix,
        description,
        sourceLabel,
        sourceUrl: 'https://freespeech.sflc.in/content-block',
        contentUrl: contentType === 'url' ? handlePrefix : `https://example.org/${handlePrefix}`,
        issueCategory: issue.category,
        keywords: kwList,
        isJournalistOrNewsMedia
      });
    }
  });

  // Sort newest first
  return records.sort((a, b) => b.reportedDate.localeCompare(a.reportedDate));
}

const INITIAL_RECORDS = buildIllustrativeDataset();

/* ============================================================================
   4. HELPER UTILITIES
   ============================================================================ */

const fmtNum = (n: number) => n.toLocaleString('en-US');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDateEditorial(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, '0')} ${MONTH_SHORT[m - 1]} ${y}`;
}

function getTodayFormatted(): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(new Date());
  } catch {
    return 'Thursday, December 17, 2026';
  }
}

function matchesDateFilter(record: ContentBlock, filters: GlobalFilters): boolean {
  if (filters.datePreset === 'All years') return true;
  if (filters.datePreset === 'Custom') {
    if (filters.customFrom && record.reportedDate < filters.customFrom) return false;
    if (filters.customTo && record.reportedDate > filters.customTo) return false;
    return true;
  }
  return record.reportedDate.startsWith(filters.datePreset);
}

/* ============================================================================
   5. BRAND PLATFORM ICONS (INLINE SVG)
   ============================================================================ */

const PlatformIcon: React.FC<{ platform: string; size?: number }> = ({ platform, size = 15 }) => {
  switch (platform) {
    case 'YouTube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <rect width="24" height="24" rx="5" fill="#B91C1C" />
          <polygon points="10,8 16.5,12 10,16" fill="#FFFFFF" />
        </svg>
      );
    case 'X / Twitter':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <rect width="24" height="24" rx="5" fill="#121417" />
          <path d="M16.9 6h2.2l-4.8 5.5L20 18h-4.4l-3.4-4.5L8.2 18H6l5.1-5.9L5.6 6h4.5l3.1 4.1L16.9 6z" fill="#FFFFFF" />
        </svg>
      );
    case 'Instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <rect width="24" height="24" rx="5" fill="#9D174D" />
          <rect x="6" y="6" width="12" height="12" rx="3.5" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
          <circle cx="12" cy="12" r="2.7" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
          <circle cx="15.8" cy="8.2" r="0.9" fill="#FFFFFF" />
        </svg>
      );
    case 'Facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <rect width="24" height="24" rx="5" fill="#1D4ED8" />
          <path d="M15.4 13l.4-2.6h-2.5V8.7c0-.7.3-1.4 1.5-1.4h1.1V5.1S14.9 5 13.9 5c-2.1 0-3.4 1.3-3.4 3.5v1.9H8.2V13h2.3v6h2.8v-6h2.1z" fill="#FFFFFF" />
        </svg>
      );
    case 'Telegram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <rect width="24" height="24" rx="5" fill="#0369A1" />
          <path d="M18.2 6.8L5.7 11.6c-.8.3-.8.8-.1 1l3.2 1 7.4-4.7c.3-.2.7-.1.4.1l-6 5.4-.2 3.3c.3 0 .5-.2.7-.3l1.6-1.6 3.3 2.4c.6.3 1 .2 1.2-.6l2.1-10c.2-.9-.3-1.3-1.1-.8z" fill="#FFFFFF" />
        </svg>
      );
    case 'Reddit':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <rect width="24" height="24" rx="5" fill="#C2410C" />
          <circle cx="12" cy="13.5" r="4.8" fill="#FFFFFF" />
          <circle cx="10.2" cy="13" r="0.85" fill="#C2410C" />
          <circle cx="13.8" cy="13" r="0.85" fill="#C2410C" />
          <path d="M10.2 15.2c.9.7 2.7.7 3.6 0" stroke="#C2410C" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </svg>
      );
    default:
      return <Globe size={size} className="shrink-0" />;
  }
};

/* ============================================================================
   5B. OFFICIAL SFLC.IN PNG LOGO (WITH AUTOMATIC FALLBACK) & CC BY-NC-SA BADGE
   ============================================================================ */

const SFLC_LOGO_PNG_SOURCES = [
  '/sflc-logo.png',
  'https://freespeech.sflc.in/wp-content/uploads/2023/12/sflc-logo.png',
  'https://sflc.in/wp-content/uploads/2023/08/sflc-logo.png',
  'https://sflc.in/wp-content/uploads/2021/04/sflc-logo.png'
];

// Exact calligraphic vector paths for the sflc.in logo, rasterized to a crisp retina PNG data URI
// if external/local PNG files are unavailable in a sandboxed preview.
const SFLC_LOGO_SVG_MARKUP = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="148" viewBox="0 0 120 74">
  <g fill="#0A78B8">
    <!-- calligraphic s -->
    <path d="M21.2 25.8c-1.8-1.5-4.3-2.3-7.3-2.3-5.2 0-9.6 3.1-9.6 7.9 0 3.3 2 5.4 5.5 7.2 2.9 1.5 4.4 2.7 4.4 4.7 0 2.4-2.1 4.1-5.1 4.1-2.5 0-4.9-1.2-6.6-3.1L0 47.7c2 2.4 5.2 3.8 8.9 3.8 6.4 0 11.2-3.7 11.2-8.9 0-3.7-2.2-5.9-6-7.8-2.7-1.4-4.1-2.5-4.1-4.3 0-1.9 1.6-3.3 4.1-3.3 1.9 0 3.7.7 5.2 2.1l1.9-3.5z"/>
    <!-- sweeping cursive f -->
    <path d="M46.6 15.6c-1.7-1.6-4.2-2.7-7.1-2.7-6.6 0-11.2 4.9-13.2 13.7l-.7 3.2h-4.6l-.8 3.6h4.7l-3.9 19.7c-1.5 7.4-3.7 12.1-6.9 15.6l1.7 1.9c5.6-3.4 9.5-9.8 11.4-19.5l3.5-17.7h7.2l.8-3.6h-7.3l.7-3.4c1.1-5.5 3.3-8.6 6.4-8.6 1.5 0 2.9.8 4.2 2.2l3.9-4.4z"/>
    <!-- tall slanted l -->
    <path d="M45.7 11.2l11-4.1h1.1l-7.2 36.2c-.4 2.1-.1 3 .9 3 .9 0 2.1-.7 3.5-1.9l1.2 2.5c-2.6 2.5-5.7 4.1-8.5 4.1-3.3 0-5.1-2-4.3-6.2l6.1-30.7-4.2.9.4-3.8z"/>
    <!-- graceful italic c -->
    <path d="M81.2 32.1c-1.6-2.4-4.4-4-8.2-4-8.2 0-14.4 7-14.4 15.8 0 6.5 4.1 11.2 10.7 11.2 4.6 0 8.5-2.2 11.6-6.2l-2.3-2.2c-2.2 2.4-4.7 3.7-7.5 3.7-4.1 0-6.5-2.9-6.5-7.6 0-5.8 3.6-10.7 8.1-10.7 2.2 0 3.9 1.1 4.8 3l3.7-3z"/>
    <!-- dot -->
    <circle cx="85.8" cy="48.1" r="3.1"/>
    <!-- i dot + stem -->
    <circle cx="99.1" cy="25.2" r="3.1"/>
    <path d="M91.5 34.4l6.8-2.6h.9l-3.3 15.2c-.3 1.3 0 1.9.8 1.9.7 0 1.6-.6 2.6-1.5l1 2c-1.9 1.8-4.2 3.1-6.5 3.1-2.5 0-3.9-1.6-3.3-4.7l2.6-11.5-2.1.6.5-2.5z"/>
    <!-- n -->
    <path d="M101.6 34.4l6.2-2.6h.9l-.9 4.2c2.2-2.5 4.9-4.2 7.5-4.2 3.1 0 4.8 2 4.1 5.6l-2.3 10.6c-.3 1.3 0 1.8.8 1.8.7 0 1.5-.5 2.1-1.2l.8 1.9c-1.7 1.7-3.7 2.8-5.7 2.8-2.4 0-3.7-1.6-3.1-4.6l2.1-9.9c.4-1.9-.2-2.9-1.6-2.9-1.6 0-3.5 1.4-5.2 3.5l-2.5 11.5h-4.7l3.2-14.5-2.1.6.4-2.6z"/>
  </g>
</svg>`;

function useSflcPngFallback(): string {
  const [pngUrl, setPngUrl] = useState<string>('');

  useEffect(() => {
    const svgBlob = new Blob([SFLC_LOGO_SVG_MARKUP], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 148;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 240, 148);
          setPngUrl(canvas.toDataURL('image/png'));
        }
      } catch {
        setPngUrl(`data:image/svg+xml;utf8,${encodeURIComponent(SFLC_LOGO_SVG_MARKUP)}`);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPngUrl(`data:image/svg+xml;utf8,${encodeURIComponent(SFLC_LOGO_SVG_MARKUP)}`);
    };
    img.src = url;
  }, []);

  return pngUrl;
}

const SflcLogo: React.FC<{ className?: string }> = ({ className = 'h-7 w-auto' }) => {
  const [srcIndex, setSrcIndex] = useState(0);
  const [useGeneratedPng, setUseGeneratedPng] = useState(false);
  const fallbackPng = useSflcPngFallback();

  const currentSrc =
    !useGeneratedPng && srcIndex < SFLC_LOGO_PNG_SOURCES.length
      ? SFLC_LOGO_PNG_SOURCES[srcIndex]
      : fallbackPng;

  if (!currentSrc) {
    return <span className={`${className} inline-block`} aria-label="SFLC.in" />;
  }

  return (
    <img
      src={currentSrc}
      alt="SFLC.in — Software Freedom Law Center, India"
      className={`${className} object-contain select-none`}
      onError={() => {
        if (!useGeneratedPng) {
          if (srcIndex + 1 < SFLC_LOGO_PNG_SOURCES.length) {
            setSrcIndex((i) => i + 1);
          } else {
            setUseGeneratedPng(true);
          }
        }
      }}
    />
  );
};

const CcByNcSaBadge: React.FC<{ className?: string }> = ({ className = 'h-8 w-auto' }) => (
  <svg
    viewBox="0 0 118 42"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Creative Commons Attribution-NonCommercial-ShareAlike License"
  >
    <defs>
      <linearGradient id="ccBgGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D6D6D6" />
        <stop offset="100%" stopColor="#AFAFAF" />
      </linearGradient>
    </defs>
    {/* Outer rounded frame */}
    <rect x="0.75" y="0.75" width="116.5" height="40.5" rx="4" fill="url(#ccBgGrad)" stroke="#1A1A1A" strokeWidth="1.5" />
    {/* Bottom black strip for BY NC SA */}
    <path d="M1.5 29 H116.5 V37.5 A3 3 0 0 1 113.5 40.5 H4.5 A3 3 0 0 1 1.5 37.5 Z" fill="#111111" />

    {/* Large CC Emblem on left */}
    <circle cx="21" cy="21" r="15.5" fill="#FFFFFF" stroke="#111111" strokeWidth="2.8" />
    <text
      x="21"
      y="25.5"
      textAnchor="middle"
      fill="#111111"
      fontFamily="Inter, Arial, sans-serif"
      fontWeight="900"
      fontSize="13.5"
      letterSpacing="-0.8"
    >
      CC
    </text>

    {/* BY circle (Person icon) */}
    <g transform="translate(52, 15)">
      <circle cx="0" cy="0" r="9.5" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
      <circle cx="0" cy="-3.4" r="1.9" fill="#111111" />
      <path d="M-3.2 -0.5 H3.2 V3.4 H1.8 V7 H-1.8 V3.4 H-3.2 Z" fill="#111111" />
    </g>

    {/* NC circle (Crossed Dollar icon) */}
    <g transform="translate(76, 15)">
      <circle cx="0" cy="0" r="9.5" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
      <text
        x="0"
        y="4.2"
        textAnchor="middle"
        fill="#111111"
        fontFamily="Inter, Arial, sans-serif"
        fontWeight="800"
        fontSize="11.5"
      >
        $
      </text>
      <line x1="-6.5" y1="-4.5" x2="6.5" y2="4.5" stroke="#111111" strokeWidth="1.8" />
    </g>

    {/* SA circle (ShareAlike circular arrow) */}
    <g transform="translate(100, 15)">
      <circle cx="0" cy="0" r="9.5" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
      <path
        d="M-3.2 -1.2 A4.3 4.3 0 1 1 -1.8 4.1"
        fill="none"
        stroke="#111111"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <polygon points="-5.6,-1.6 -1.4,-1.6 -3.5,1.8" fill="#111111" />
    </g>

    {/* Bottom white labels */}
    <text x="52" y="37.5" textAnchor="middle" fill="#FFFFFF" fontFamily="'JetBrains Mono', monospace" fontWeight="700" fontSize="8">
      BY
    </text>
    <text x="76" y="37.5" textAnchor="middle" fill="#FFFFFF" fontFamily="'JetBrains Mono', monospace" fontWeight="700" fontSize="8">
      NC
    </text>
    <text x="100" y="37.5" textAnchor="middle" fill="#FFFFFF" fontFamily="'JetBrains Mono', monospace" fontWeight="700" fontSize="8">
      SA
    </text>
  </svg>
);

/* ============================================================================
   6. SEARCHABLE LEGISLATION DROPDOWN COMPONENT (KEYBOARD ACCESSIBLE)
   ============================================================================ */

interface LegislationDropdownProps {
  value: string;
  onChange: (val: string) => void;
  counts: Record<string, number>;
  totalCount: number;
  dark?: boolean;
  label?: string;
}

const LegislationDropdown: React.FC<LegislationDropdownProps> = ({
  value,
  onChange,
  counts,
  totalCount,
  dark = false,
  label = 'Filter by legislation'
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const options = useMemo(() => {
    const base = [
      { name: 'All Legislation', count: totalCount },
      ...LEGISLATIONS.map((leg) => ({ name: leg, count: counts[leg] ?? 0 }))
    ];
    if (!query.trim()) return base;
    const q = query.trim().toLowerCase();
    return base.filter((o) => o.name.toLowerCase().includes(q));
  }, [counts, totalCount, query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setHighlightIdx(0);
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const selectedCount = value === 'All Legislation' ? totalCount : counts[value] ?? 0;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && options[highlightIdx]) {
      e.preventDefault();
      onChange(options[highlightIdx].name);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full" onKeyDown={handleKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded border text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#195CA5] ${
          dark
            ? 'bg-[#2E2E2E] border-[#444444] text-[#F2F1EC] hover:border-[#666666]'
            : 'bg-[#DFDED6] border-[#B1B0A7] text-[#121417] hover:border-[#8C8B82]'
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          <Scale size={15} className={dark ? 'text-[#B5B4AC]' : 'text-[#454A50]'} />
          <span className="truncate">{value}</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              dark ? 'bg-[#3D3D3D] text-[#E1E0D8]' : 'bg-[#C6C5BC] text-[#121417]'
            }`}
          >
            ({fmtNum(selectedCount)})
          </span>
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${
            dark ? 'text-[#B5B4AC]' : 'text-[#454A50]'
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 mt-1 z-50 rounded border shadow-lg overflow-hidden ${
            dark
              ? 'bg-[#242424] border-[#4A4A4A] text-[#F2F1EC]'
              : 'bg-[#D8D7CF] border-[#9E9D94] text-[#121417]'
          }`}
        >
          <div
            className={`p-2 border-b ${
              dark ? 'border-[#3C3C3C]' : 'border-[#B1B0A7]'
            }`}
          >
            <div className="relative flex items-center">
              <Search
                size={13}
                className={`absolute left-2.5 ${dark ? 'text-[#A0A09A]' : 'text-[#454A50]'}`}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIdx(0);
                }}
                placeholder="Search section or law..."
                className={`w-full pl-8 pr-2 py-1.5 text-xs rounded border focus:outline-none focus:ring-1 focus:ring-[#195CA5] ${
                  dark
                    ? 'bg-[#1A1A1A] border-[#444444] text-[#F2F1EC] placeholder:text-[#8E8E88]'
                    : 'bg-[#E1E0D8] border-[#B1B0A7] text-[#121417] placeholder:text-[#5F646B]'
                }`}
              />
            </div>
          </div>

          <ul className="max-h-60 overflow-y-auto py-1">
            {options.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-[#454A50] text-center">
                No matching legislation
              </li>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.name === value;
                const isHighlighted = idx === highlightIdx;
                return (
                  <li
                    key={opt.name}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => {
                      onChange(opt.name);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#195CA5] text-white font-semibold'
                        : isHighlighted
                        ? dark
                          ? 'bg-[#353535]'
                          : 'bg-[#C5C4BA]'
                        : ''
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      {isSelected ? <Check size={13} /> : <span className="w-[13px]" />}
                      <span className="truncate">{opt.name}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums text-xs ${
                        isSelected
                          ? 'text-white/90'
                          : dark
                          ? 'text-[#B5B4AC]'
                          : 'text-[#454A50]'
                      }`}
                    >
                      {fmtNum(opt.count)}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   7. INTERACTIVE INDIA CHOROPLETH MAP COMPONENT (CARTOGRAPHIC GEOJSON + FALLBACK)
   ============================================================================ */

interface IndiaMapProps {
  stateCounts: Record<string, number>;
  selectedState: string;
  onSelectState: (stateName: string) => void;
}

interface ProjectedFeature {
  name: string;
  pathD: string;
}

const GEOJSON_SOURCES = [
  'https://gist.githubusercontent.com/jbrobst/56c13bbbf9d97d187fea01ca62ea5112/raw/e388c4cae20aa53cb5090210a42ebb9b765c0a36/india_states.geojson',
  'https://raw.githubusercontent.com/geohacker/india/master/state/india_telengana.geojson'
];

function projectLonLatToSvg(lon: number, lat: number): [number, number] {
  // Tuned aspect-corrected projection for India (lon 68.0–97.6, lat 6.5–37.2)
  const x = 18 + ((lon - 68.0) / 29.8) * 464;
  const y = 16 + ((37.3 - lat) / 30.8) * 528;
  return [x, y];
}

function ringToPath(ring: number[][]): string {
  if (!ring || ring.length < 3) return '';
  return (
    ring
      .map((pt, i) => {
        const [x, y] = projectLonLatToSvg(pt[0], pt[1]);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

const FALLBACK_FEATURES: ProjectedFeature[] = INDIA_STATES_GEO.map((st) => ({
  name: st.name,
  pathD: ringToPath(st.coords)
}));

const IndiaChoroplethMap: React.FC<IndiaMapProps> = ({
  stateCounts,
  selectedState,
  onSelectState
}) => {
  const [features, setFeatures] = useState<ProjectedFeature[]>(FALLBACK_FEATURES);
  const [hovered, setHovered] = useState<{ name: string; count: number; x: number; y: number } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const url of GEOJSON_SOURCES) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const geo = await res.json();
          if (!geo || !Array.isArray(geo.features)) continue;

          const parsed: ProjectedFeature[] = [];
          for (const f of geo.features) {
            const props = f.properties || {};
            const rawName = props.ST_NM || props.NAME_1 || props.st_nm || props.name || '';
            const name = normalizeGeoStateName(rawName);
            const geom = f.geometry;
            if (!name || !geom) continue;

            let d = '';
            if (geom.type === 'Polygon') {
              d = geom.coordinates.map(ringToPath).join(' ');
            } else if (geom.type === 'MultiPolygon') {
              d = geom.coordinates
                .map((poly: number[][][]) => poly.map(ringToPath).join(' '))
                .join(' ');
            }
            if (d) parsed.push({ name, pathD: d });
          }

          if (!cancelled && parsed.length >= 25) {
            setFeatures(parsed);
            break;
          }
        } catch {
          // Silently try next source or retain detailed fallback
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Subtle Lakshadweep island dots for cartographic completeness
  const lakshadweepDots = [
    [72.6, 11.1],
    [72.2, 10.8],
    [72.8, 10.6],
    [73.0, 10.1],
    [73.1, 8.3]
  ].map(([lon, lat]) => projectLonLatToSvg(lon, lat));

  return (
    <div ref={boxRef} className="relative flex flex-col items-center">
      {hovered && (
        <div
          className="pointer-events-none absolute z-30 rounded bg-[#121417] text-[#F5F4F0] px-2.5 py-1.5 text-xs border border-[#3A3D42] shadow-md"
          style={{
            left: Math.min(Math.max(8, hovered.x + 12), 185),
            top: Math.max(8, hovered.y - 46)
          }}
        >
          <div className="font-semibold">{hovered.name}</div>
          <div className="font-mono-num text-[11px] text-[#7EB4E2]">
            {fmtNum(hovered.count)} documented blocks
          </div>
        </div>
      )}

      <svg
        viewBox="0 0 500 560"
        className="w-full max-w-[330px] h-auto select-none"
        role="img"
        aria-label="Interactive reference map of India showing documented content blocks by state and union territory"
      >
        {features.map((feat, idx) => {
          const count = stateCounts[feat.name] || 0;
          const isSelected = feat.name === selectedState;
          return (
            <path
              key={`${feat.name}-${idx}`}
              d={feat.pathD}
              fill={isSelected ? '#0E86EA' : '#EBEBE6'}
              stroke={isSelected ? '#0B5EA8' : '#585D63'}
              strokeWidth={isSelected ? 1.5 : 1.05}
              strokeLinejoin="round"
              className="cursor-pointer transition-colors hover:fill-[#D6E4F3] focus:outline-none"
              style={isSelected ? { fill: '#0E86EA' } : undefined}
              tabIndex={0}
              role="button"
              aria-label={`${feat.name}: ${count} documented blocks`}
              aria-pressed={isSelected}
              onClick={() => onSelectState(feat.name)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectState(feat.name);
                }
              }}
              onMouseMove={(e) => {
                const rect = boxRef.current?.getBoundingClientRect();
                if (!rect) return;
                setHovered({
                  name: feat.name,
                  count,
                  x: e.clientX - rect.left,
                  y: e.clientY - rect.top
                });
              }}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}

        {/* Lakshadweep Islands */}
        {lakshadweepDots.map(([cx, cy], i) => (
          <circle
            key={`lak-${i}`}
            cx={cx}
            cy={cy}
            r="2"
            fill="#EBEBE6"
            stroke="#585D63"
            strokeWidth="0.9"
          />
        ))}
      </svg>

      {/* Clean Legend matching reference design */}
      <div className="mt-2 flex flex-col items-center gap-1 text-[11.5px] text-[#454A50]">
        <div className="flex items-center justify-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3.5 h-3.5 rounded-[3px] bg-[#0E86EA] border border-[#0B5EA8]" />
            <span className="font-medium text-[#121417]">Selected state</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3.5 h-3.5 rounded-[3px] bg-[#EBEBE6] border border-[#6E7379]" />
            <span>Other states</span>
          </span>
        </div>
        <span className="text-[11px] text-[#5A5F65]">Reference map · state boundaries</span>
      </div>
    </div>
  );
};

/* ============================================================================
   7B. INTERACTIVE 3D GLOBE WORD CLOUD COMPONENT (FIBONACCI SPHERE)
   ============================================================================ */

interface StyledKeyword {
  word: string;
  count: number;
  fontSize: number;
  color: string;
  fontWeight: number;
}

interface KeywordGlobeProps {
  keywords: StyledKeyword[];
  selectedState: string;
  onHoverKeyword: (kw: { word: string; count: number } | null) => void;
  onSelectKeyword: (word: string) => void;
}

interface SpherePoint {
  kw: StyledKeyword;
  x: number;
  y: number;
  z: number;
}

const KeywordGlobeCloud: React.FC<KeywordGlobeProps> = ({
  keywords,
  selectedState,
  onHoverKeyword,
  onSelectKeyword
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointsRef = useRef<SpherePoint[]>([]);
  const isDraggingRef = useRef(false);
  const dragDistanceRef = useRef(0);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredWord, setHoveredWord] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [, setTick] = useState(0);

  const radius = 108;

  // Distribute keywords evenly on a 3D Fibonacci sphere (anchoring #1 keyword at front)
  useEffect(() => {
    const n = keywords.length;
    if (n === 0) {
      pointsRef.current = [];
      return;
    }

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const pts: SpherePoint[] = keywords.map((kw, i) => {
      if (i === 0) {
        // Place the top keyword right at the front center of the globe
        return { kw, x: 0, y: 0, z: radius };
      }
      const idx = i - 1;
      const count = Math.max(1, n - 1);
      const yNorm = 1 - ((idx + 0.5) / count) * 2; // 1 to -1
      const rAtY = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * (idx + 1);
      return {
        kw,
        x: Math.cos(theta) * rAtY * radius,
        y: yNorm * radius,
        z: Math.sin(theta) * rAtY * radius
      };
    });

    pointsRef.current = pts;
    setTick((t) => t + 1);
  }, [keywords]);

  const rotatePoints = (pts: SpherePoint[], angleX: number, angleY: number) => {
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const cosX = Math.cos(angleX);
    const sinX = Math.sin(angleX);

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      // Rotate around Y axis
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.z * cosY + p.x * sinY;
      // Rotate around X axis
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + p.y * sinX;

      p.x = x1;
      p.y = y2;
      p.z = z2;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    dragDistanceRef.current = 0;
    setIsDragging(true);
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only rotate the globe while the user is actively holding and dragging
    if (!isDraggingRef.current) return;

    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    dragDistanceRef.current += Math.hypot(dx, dy);

    const ay = dx * 0.009;
    const ax = -dy * 0.009;
    rotatePoints(pointsRef.current, ax, ay);
    setTick((t) => (t + 1) % 100000);
  };

  const stopDragging = () => {
    isDraggingRef.current = false;
    setIsDragging(false);
  };

  const handlePointerLeave = () => {
    stopDragging();
    setHoveredWord(null);
    onHoverKeyword(null);
  };

  // Gentle perspective projection sorted back-to-front so words stay crisp and never clip
  const perspective = 520;
  const projected = pointsRef.current
    .map((p) => {
      const scale = perspective / (perspective - p.z); // ~0.83 (back) to ~1.26 (front)
      const depthNorm = (p.z + radius) / (2 * radius); // 0 (back) -> 1 (front)
      return {
        kw: p.kw,
        screenX: p.x * scale,
        screenY: p.y * scale,
        scale,
        depthNorm,
        opacity: p.z < 0 ? 0.16 + depthNorm * 0.45 : 0.68 + (depthNorm - 0.5) * 0.64,
        zIndex: Math.round(depthNorm * 100)
      };
    })
    .sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onPointerLeave={handlePointerLeave}
      className={`relative w-full h-[295px] flex items-center justify-center overflow-hidden select-none touch-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      aria-label={`Interactive 3D keyword globe for ${selectedState}. Click and drag to rotate.`}
    >
      {/* Subtle editorial meridian rings to accentuate the globe silhouette */}
      <svg
        viewBox="0 0 280 280"
        className="pointer-events-none absolute w-[256px] h-[256px] opacity-40"
        aria-hidden="true"
      >
        <circle cx="140" cy="140" r="122" fill="none" stroke="#9B9A91" strokeWidth="1" strokeDasharray="3 4" />
        <ellipse cx="140" cy="140" rx="122" ry="42" fill="none" stroke="#A6A59C" strokeWidth="0.8" strokeDasharray="2 4" />
        <ellipse cx="140" cy="140" rx="54" ry="122" fill="none" stroke="#A6A59C" strokeWidth="0.8" strokeDasharray="2 4" />
      </svg>

      {/* Projected 3D Keywords */}
      {projected.map(({ kw, screenX, screenY, scale, depthNorm, opacity, zIndex }) => {
        const isHovered = hoveredWord === kw.word;
        // Map flat-mode font size (11.5–31) into a compact, readable globe size (10.5–17.5px)
        // and cap long multi-word labels so they never clip at the globe edges
        const mappedBase = 10.5 + ((Math.min(kw.fontSize, 31) - 11.5) / 19.5) * 7;
        const lengthCapped = kw.word.length > 13 ? Math.min(mappedBase, 15.5) : mappedBase;
        const isFarBack = depthNorm < 0.25 && !isHovered;
        return (
          <button
            key={kw.word}
            type="button"
            onMouseEnter={() => {
              setHoveredWord(kw.word);
              onHoverKeyword({ word: kw.word, count: kw.count });
            }}
            onMouseLeave={() => {
              setHoveredWord(null);
              onHoverKeyword(null);
            }}
            onFocus={() => {
              setHoveredWord(kw.word);
              onHoverKeyword({ word: kw.word, count: kw.count });
            }}
            onBlur={() => {
              setHoveredWord(null);
              onHoverKeyword(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              // Ignore click if the user was dragging the globe
              if (dragDistanceRef.current > 5) return;
              onSelectKeyword(kw.word);
            }}
            title={`${kw.word}: ${kw.count} mentions in ${selectedState}`}
            className={`absolute whitespace-nowrap rounded px-1.5 py-0.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#195CA5] ${
              isFarBack ? 'pointer-events-none' : ''
            } ${
              isHovered && !isDragging ? 'bg-[#DCE8F6] ring-1 ring-[#195CA5]' : 'hover:bg-[#DCE8F6]/70'
            }`}
            style={{
              left: '50%',
              top: '50%',
              transform: `translate(-50%, -50%) translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) scale(${
                isHovered && !isDragging ? (scale * 1.08).toFixed(3) : scale.toFixed(3)
              })`,
              opacity: isHovered && !isDragging ? 1 : opacity,
              zIndex: isHovered && !isDragging ? 200 : zIndex,
              fontSize: `${lengthCapped.toFixed(1)}px`,
              color: isHovered && !isDragging ? '#195CA5' : kw.color,
              fontWeight: kw.fontWeight,
              lineHeight: 1.1,
              textShadow: depthNorm >= 0.5 ? '0 0 8px rgba(208, 207, 198, 0.92)' : 'none'
            }}
          >
            {kw.word}
          </button>
        );
      })}
    </div>
  );
};

/* ============================================================================
   8. MAIN APPLICATION COMPONENT
   ============================================================================ */

export default function App() {
  // Core central data store (easily replaceable by an API fetch hook)
  const [records, setRecords] = useState<ContentBlock[]>(INITIAL_RECORDS);

  // Global dashboard filters
  const [globalFilters, setGlobalFilters] = useState<GlobalFilters>({
    platform: 'All Platforms',
    legislation: 'All Legislation',
    datePreset: 'All years',
    customFrom: '',
    customTo: ''
  });

  // Section-level UI states
  const [granularity, setGranularity] = useState<'Yearly' | 'Quarterly' | 'Monthly'>('Yearly');
  const [timeViewMode, setTimeViewMode] = useState<'Chart' | 'Table'>('Chart');
  const [activeClassTab, setActiveClassTab] = useState<'all' | ContentType>('all');
  const [selectedState, setSelectedState] = useState<string>('West Bengal');
  const [stateSearch, setStateSearch] = useState<string>('');
  const [stateDropdownOpen, setStateDropdownOpen] = useState<boolean>(false);
  const [hoveredKeyword, setHoveredKeyword] = useState<{ word: string; count: number } | null>(null);
  const [keywordCloudMode, setKeywordCloudMode] = useState<'globe' | 'flat'>('globe');
  const [selectedTrendingMonth, setSelectedTrendingMonth] = useState<string>('2026-11');

  // Local table filters (independent of global filters, but scoped to globally filtered records)
  const [tableFilters, setTableFilters] = useState<TableLocalFilters>({
    search: '',
    contentType: 'all',
    legislation: 'All Legislation',
    fromDate: '',
    toDate: '',
    journalistsOnly: false
  });
  const [sortField, setSortField] = useState<SortField>('reportedDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Navigation, modals & toast
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [inspectedRecord, setInspectedRecord] = useState<ContentBlock | null>(null);
  const [inspectedIssue, setInspectedIssue] = useState<{
    monthLabel: string;
    title: string;
    count: number;
    legislations: string[];
    platforms: string[];
    description: string;
  } | null>(null);
  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  // Report a Ban form state
  const [reportForm, setReportForm] = useState({
    platform: 'YouTube' as ContentBlock['platform'],
    contentType: 'post' as ContentType,
    legislation: 'Section 69A',
    state: 'West Bengal',
    reportedDate: '2026-12-17',
    title: '',
    sourceLabel: '',
    description: '',
    isJournalistOrNewsMedia: false
  });

  const stateDropdownRef = useRef<HTMLDivElement>(null);
  const recordsSectionRef = useRef<HTMLElement>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (stateDropdownRef.current && !stateDropdownRef.current.contains(e.target as Node)) {
        setStateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  /* --------------------------------------------------------------------------
     FACETED FILTERING ENGINE (UNIQUE RECORD IDs)
     -------------------------------------------------------------------------- */

  // 1. Records matching Legislation + Date (used to compute Platform facet counts)
  const recordsForPlatformFacet = useMemo(() => {
    return records.filter((r) => {
      if (
        globalFilters.legislation !== 'All Legislation' &&
        !r.legislation.includes(globalFilters.legislation)
      ) {
        return false;
      }
      return matchesDateFilter(r, globalFilters);
    });
  }, [records, globalFilters.legislation, globalFilters.datePreset, globalFilters.customFrom, globalFilters.customTo]);

  const platformFacetCounts = useMemo(() => {
    const map: Record<string, number> = {};
    PLATFORMS.forEach((p) => (map[p] = 0));
    recordsForPlatformFacet.forEach((r) => {
      map[r.platform] = (map[r.platform] || 0) + 1;
    });
    return map;
  }, [recordsForPlatformFacet]);

  // 2. Records matching Platform + Date (used to compute Legislation facet counts)
  const recordsForLegislationFacet = useMemo(() => {
    return records.filter((r) => {
      if (globalFilters.platform !== 'All Platforms' && r.platform !== globalFilters.platform) {
        return false;
      }
      return matchesDateFilter(r, globalFilters);
    });
  }, [records, globalFilters.platform, globalFilters.datePreset, globalFilters.customFrom, globalFilters.customTo]);

  const legislationFacetCounts = useMemo(() => {
    const map: Record<string, number> = {};
    LEGISLATIONS.forEach((l) => (map[l] = 0));
    // Count a multi-provision record once under each applicable legislation
    recordsForLegislationFacet.forEach((r) => {
      const uniqueProvisions = new Set(r.legislation);
      uniqueProvisions.forEach((leg) => {
        if (map[leg] !== undefined) map[leg] += 1;
      });
    });
    return map;
  }, [recordsForLegislationFacet]);

  // 3. Globally filtered unique records (powers KPIs, Charts, Classification, Map, Keywords, Trending, and Table scope)
  const globalFilteredRecords = useMemo(() => {
    const seen = new Set<string>();
    return records.filter((r) => {
      if (seen.has(r.id)) return false;
      if (globalFilters.platform !== 'All Platforms' && r.platform !== globalFilters.platform) {
        return false;
      }
      if (
        globalFilters.legislation !== 'All Legislation' &&
        !r.legislation.includes(globalFilters.legislation)
      ) {
        return false;
      }
      if (!matchesDateFilter(r, globalFilters)) return false;
      seen.add(r.id);
      return true;
    });
  }, [records, globalFilters]);

  const hasActiveGlobalFilters =
    globalFilters.platform !== 'All Platforms' ||
    globalFilters.legislation !== 'All Legislation' ||
    globalFilters.datePreset !== 'All years';

  const resetGlobalFilters = () => {
    setGlobalFilters({
      platform: 'All Platforms',
      legislation: 'All Legislation',
      datePreset: 'All years',
      customFrom: '',
      customTo: ''
    });
    setPage(1);
    showToast('All global filters reset');
  };

  /* --------------------------------------------------------------------------
     KPI METRICS (DYNAMICALLY CALCULATED FROM UNIQUE RECORDS)
     -------------------------------------------------------------------------- */

  const kpiMetrics = useMemo(() => {
    const total = globalFilteredRecords.length;
    const targetYear =
      globalFilters.datePreset !== 'All years' && globalFilters.datePreset !== 'Custom'
        ? Number(globalFilters.datePreset)
        : 2026;
    const prevYear = targetYear - 1;

    // For YoY comparison, use records filtered by platform & legislation (across all years)
    const yearSeriesRecords = records.filter((r) => {
      if (globalFilters.platform !== 'All Platforms' && r.platform !== globalFilters.platform) {
        return false;
      }
      if (
        globalFilters.legislation !== 'All Legislation' &&
        !r.legislation.includes(globalFilters.legislation)
      ) {
        return false;
      }
      return true;
    });

    const currentYearCount = yearSeriesRecords.filter((r) =>
      r.reportedDate.startsWith(String(targetYear))
    ).length;
    const prevYearCount = yearSeriesRecords.filter((r) =>
      r.reportedDate.startsWith(String(prevYear))
    ).length;

    const yoyPct =
      prevYearCount > 0
        ? ((currentYearCount - prevYearCount) / prevYearCount) * 100
        : null;

    const years = ['2021', '2022', '2023', '2024', '2025', '2026'];
    const sparkData = years.map((yr) => ({
      year: yr,
      count: yearSeriesRecords.filter((r) => r.reportedDate.startsWith(yr)).length
    }));

    return {
      total,
      targetYear,
      prevYear,
      currentYearCount,
      yoyPct,
      sparkData
    };
  }, [globalFilteredRecords, records, globalFilters.platform, globalFilters.legislation, globalFilters.datePreset]);

  /* --------------------------------------------------------------------------
     TIME-SERIES DATA (SINGLE BLUE SERIES — DOCUMENTED BLOCKS)
     -------------------------------------------------------------------------- */

  const timeSeriesData = useMemo(() => {
    if (granularity === 'Yearly') {
      const years = ['2021', '2022', '2023', '2024', '2025', '2026'];
      return years.map((yr) => ({
        period: yr,
        count: globalFilteredRecords.filter((r) => r.reportedDate.startsWith(yr)).length
      }));
    }

    if (granularity === 'Quarterly') {
      const buckets: { period: string; match: (iso: string) => boolean }[] = [];
      ['2025', '2026'].forEach((yr) => {
        for (let q = 1; q <= 4; q++) {
          const startM = (q - 1) * 3 + 1;
          const endM = q * 3;
          buckets.push({
            period: `Q${q} ${yr}`,
            match: (iso) => {
              if (!iso.startsWith(yr)) return false;
              const m = Number(iso.slice(5, 7));
              return m >= startM && m <= endM;
            }
          });
        }
      });
      return buckets.map((b) => ({
        period: b.period,
        count: globalFilteredRecords.filter((r) => b.match(r.reportedDate)).length
      }));
    }

    // Monthly (for selected year, or 2026 by default)
    const activeYr =
      globalFilters.datePreset !== 'All years' && globalFilters.datePreset !== 'Custom'
        ? globalFilters.datePreset
        : '2026';
    return MONTH_SHORT.map((mLabel, idx) => {
      const prefix = `${activeYr}-${String(idx + 1).padStart(2, '0')}`;
      return {
        period: `${mLabel} ${activeYr}`,
        shortLabel: mLabel,
        count: globalFilteredRecords.filter((r) => r.reportedDate.startsWith(prefix)).length
      };
    });
  }, [globalFilteredRecords, granularity, globalFilters.datePreset]);

  /* --------------------------------------------------------------------------
     CONTENT BLOCK CLASSIFICATION (DYNAMIC COUNTS & STACKED BAR)
     -------------------------------------------------------------------------- */

  const classificationStats = useMemo(() => {
    const accounts = globalFilteredRecords.filter((r) => r.contentType === 'account').length;
    const posts = globalFilteredRecords.filter((r) => r.contentType === 'post').length;
    const urls = globalFilteredRecords.filter((r) => r.contentType === 'url').length;
    const total = globalFilteredRecords.length;

    const pct = (n: number) => (total > 0 ? Number(((n / total) * 100).toFixed(1)) : 0);
    const accPct = pct(accounts);
    const postPct = pct(posts);
    const urlPct = total > 0 ? Number(Math.max(0, 100 - accPct - postPct).toFixed(1)) : 0;

    return { total, accounts, posts, urls, accPct, postPct, urlPct };
  }, [globalFilteredRecords]);

  const activeClassDetails = useMemo(() => {
    switch (activeClassTab) {
      case 'account':
        return {
          title: 'Account Blocks',
          count: classificationStats.accounts,
          desc: 'Complete user profiles, news channels, journalist handles, and community pages withheld across platforms.'
        };
      case 'post':
        return {
          title: 'Post Blocks',
          count: classificationStats.posts,
          desc: 'Individual social media posts, tweets, reels, videos, and threads restricted or removed in India.'
        };
      case 'url':
        return {
          title: 'URL Blocks',
          count: classificationStats.urls,
          desc: 'Standalone web links, news articles, and domain URLs blocked at the ISP or intermediary level.'
        };
      default:
        return {
          title: 'Total blocked items',
          count: classificationStats.total,
          desc: 'All documented content blocks combined — accounts, posts, videos, URLs, and other web assets matching the active scope.'
        };
    }
  }, [activeClassTab, classificationStats]);

  /* --------------------------------------------------------------------------
     STATE-WISE COUNTS & DYNAMIC TRENDING KEYWORD CLOUD
     -------------------------------------------------------------------------- */

  const stateCounts = useMemo(() => {
    const map: Record<string, number> = {};
    INDIA_STATES_GEO.forEach((s) => (map[s.name] = 0));
    globalFilteredRecords.forEach((r) => {
      if (r.state) {
        map[r.state] = (map[r.state] || 0) + 1;
      }
    });
    return map;
  }, [globalFilteredRecords]);

  const sortedStates = useMemo(() => {
    const all = INDIA_STATES_GEO.map((s) => s.name).sort((a, b) => a.localeCompare(b));
    if (!stateSearch.trim()) return all;
    const q = stateSearch.trim().toLowerCase();
    return all.filter((s) => s.toLowerCase().includes(q));
  }, [stateSearch]);

  const stateKeywords = useMemo(() => {
    const stateRecs = globalFilteredRecords.filter((r) => r.state === selectedState);
    const freq = new Map<string, number>();

    stateRecs.forEach((r) => {
      r.keywords.forEach((kw) => {
        const cleaned = kw.trim();
        if (!cleaned || STOP_WORDS.has(cleaned.toLowerCase())) return;
        freq.set(cleaned, (freq.get(cleaned) || 0) + 1);
      });
    });

    const entries = Array.from(freq.entries())
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 26);

    const maxF = entries[0]?.count || 1;
    const minF = entries[entries.length - 1]?.count || 1;

    // Assign proportional typographic scale & editorial colors (cobalt blue, deep charcoal, muted slate)
    const styled = entries.map((item, rank) => {
      const norm = maxF === minF ? 0.6 : (item.count - minF) / (maxF - minF);
      let fontSize = Math.round(11.5 + norm * 11);
      let color = '#4D5258';
      let fontWeight = 500;

      if (rank === 0) {
        fontSize = 31;
        color = '#195CA5';
        fontWeight = 800;
      } else if (rank === 1) {
        fontSize = 23;
        color = '#1F2328';
        fontWeight = 700;
      } else if (rank === 2) {
        fontSize = 24;
        color = '#195CA5';
        fontWeight = 800;
      } else if (rank === 3) {
        fontSize = 20;
        color = '#1F2328';
        fontWeight = 700;
      } else if (rank === 4) {
        fontSize = 20;
        color = '#3A4A5B';
        fontWeight = 600;
      } else if (rank <= 8) {
        fontSize = 16.5;
        color = rank % 2 === 1 ? '#2E5B88' : '#3C424A';
        fontWeight = 600;
      } else if (rank <= 14) {
        fontSize = 14;
        color = rank % 3 === 0 ? '#2E5B88' : '#454A50';
        fontWeight = 600;
      } else {
        fontSize = 11.5;
        color = rank % 4 === 0 ? '#375A7F' : '#555A60';
        fontWeight = 500;
      }

      return { ...item, fontSize, color, fontWeight };
    });

    // Pack into a tight, centered oval silhouette (narrow top -> hero center -> narrow bottom)
    const byRank = (idx: number) => styled[idx];

    // Build non-repeating oval rows cleanly from styled indices
    const used = new Set<number>();
    const pickRow = (indices: number[]) =>
      indices
        .filter((i) => i >= 0 && i < styled.length && !used.has(i))
        .map((i) => {
          used.add(i);
          return byRank(i);
        });

    const rows = [
      pickRow([20, 19, 14, 21]),
      pickRow([18, 11, 3, 6, 17, 22]),
      pickRow([16, 9, 1, 5, 15]),
      pickRow([23, 0, 24]),
      pickRow([13, 10, 2, 4, 7, 25]),
      pickRow([12, 8, 11, 10]),
      pickRow([14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25])
    ];

    // Append any remaining unused items neatly into the bottom row
    const leftover = styled.filter((_, idx) => !used.has(idx));
    if (leftover.length > 0) {
      rows.push(leftover);
    }

    return {
      rows: rows.filter((r) => r.length > 0),
      styled,
      sortedRaw: entries
    };
  }, [globalFilteredRecords, selectedState]);

  /* --------------------------------------------------------------------------
     TRENDING TAKEDOWNS (MONTH-WISE — DERIVED FROM SAME DATASET)
     -------------------------------------------------------------------------- */

  const trendingMonthsList = useMemo(() => {
    const months = [
      { key: '2026-06', short: 'Jun 2026', full: 'June 2026' },
      { key: '2026-07', short: 'Jul 2026', full: 'July 2026' },
      { key: '2026-08', short: 'Aug 2026', full: 'August 2026' },
      { key: '2026-09', short: 'Sep 2026', full: 'September 2026' },
      { key: '2026-10', short: 'Oct 2026', full: 'October 2026' },
      { key: '2026-11', short: 'Nov 2026', full: 'November 2026' },
      { key: '2026-12', short: 'Dec 2026', full: 'December 2026' }
    ];
    return months;
  }, []);

  const currentTrendingMonthIdx = Math.max(
    0,
    trendingMonthsList.findIndex((m) => m.key === selectedTrendingMonth)
  );
  const currentTrendingMonthObj = trendingMonthsList[currentTrendingMonthIdx];

  const trendingMonthSummary = useMemo(() => {
    const monthRecs = globalFilteredRecords.filter((r) =>
      r.reportedDate.startsWith(selectedTrendingMonth)
    );
    const byIssue = new Map<
      string,
      {
        title: string;
        count: number;
        legislations: Set<string>;
        platforms: Set<string>;
        sampleDesc: string;
      }
    >();

    monthRecs.forEach((r) => {
      const existing = byIssue.get(r.issueCategory) || {
        title: r.issueCategory,
        count: 0,
        legislations: new Set<string>(),
        platforms: new Set<string>(),
        sampleDesc: r.description
      };
      existing.count += 1;
      r.legislation.forEach((l) => existing.legislations.add(l));
      existing.platforms.add(r.platform);
      byIssue.set(r.issueCategory, existing);
    });

    const topIssues = Array.from(byIssue.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((item) => ({
        title: item.title,
        count: item.count,
        legislations: Array.from(item.legislations).slice(0, 2),
        platforms: Array.from(item.platforms).slice(0, 3),
        description: item.sampleDesc
      }));

    return {
      total: monthRecs.length,
      topIssues
    };
  }, [globalFilteredRecords, selectedTrendingMonth]);

  /* --------------------------------------------------------------------------
     DOCUMENTED RECORDS TABLE (LOCAL FILTERS + SORTING + PAGINATION)
     -------------------------------------------------------------------------- */

  const journalistMediaCount = useMemo(
    () => globalFilteredRecords.filter((r) => r.isJournalistOrNewsMedia).length,
    [globalFilteredRecords]
  );

  const tableLegislationCounts = useMemo(() => {
    const map: Record<string, number> = {};
    LEGISLATIONS.forEach((l) => (map[l] = 0));
    globalFilteredRecords.forEach((r) => {
      if (tableFilters.journalistsOnly && !r.isJournalistOrNewsMedia) return;
      if (tableFilters.contentType !== 'all' && r.contentType !== tableFilters.contentType) return;
      if (tableFilters.fromDate && r.reportedDate < tableFilters.fromDate) return;
      if (tableFilters.toDate && r.reportedDate > tableFilters.toDate) return;
      new Set(r.legislation).forEach((l) => {
        if (map[l] !== undefined) map[l] += 1;
      });
    });
    return map;
  }, [
    globalFilteredRecords,
    tableFilters.journalistsOnly,
    tableFilters.contentType,
    tableFilters.fromDate,
    tableFilters.toDate
  ]);

  const tableFilteredRecords = useMemo(() => {
    const q = tableFilters.search.trim().toLowerCase();
    const filtered = globalFilteredRecords.filter((r) => {
      if (tableFilters.journalistsOnly && !r.isJournalistOrNewsMedia) {
        return false;
      }
      if (tableFilters.contentType !== 'all' && r.contentType !== tableFilters.contentType) {
        return false;
      }
      if (
        tableFilters.legislation !== 'All Legislation' &&
        !r.legislation.includes(tableFilters.legislation)
      ) {
        return false;
      }
      if (tableFilters.fromDate && r.reportedDate < tableFilters.fromDate) return false;
      if (tableFilters.toDate && r.reportedDate > tableFilters.toDate) return false;
      if (q) {
        const hay = `${r.id} ${r.platform} ${r.title} ${r.sourceLabel} ${r.description} ${r.legislation.join(' ')} ${r.state || ''} ${r.keywords.join(' ')} ${r.isJournalistOrNewsMedia ? 'journalists news media press' : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      const av = (a[sortField] || '').toString().toLowerCase();
      const bv = (b[sortField] || '').toString().toLowerCase();
      const cmp = av.localeCompare(bv);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [globalFilteredRecords, tableFilters, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(tableFilteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return tableFilteredRecords.slice(start, start + pageSize);
  }, [tableFilteredRecords, safePage, pageSize]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const resetTableFilters = () => {
    setTableFilters({
      search: '',
      contentType: 'all',
      legislation: 'All Legislation',
      fromDate: '',
      toDate: '',
      journalistsOnly: false
    });
    setPage(1);
    showToast('Table filters reset');
  };

  const jumpToJournalistsTable = () => {
    setTableFilters((prev) => ({
      ...prev,
      journalistsOnly: true
    }));
    setPage(1);
    recordsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast('Filtered table to Journalists & News Media restrictions');
  };

  const exportCsv = () => {
    const headers = [
      'S. No.',
      'Record ID',
      'Platform',
      'Account / Post / URL',
      'Reported Date',
      'Source / Reference',
      'Description',
      'Legislation / Provision',
      'State / UT',
      'Content Type',
      'Journalists & News Media'
    ];
    const rows = tableFilteredRecords.map((r, idx) =>
      [
        idx + 1,
        r.id,
        r.platform,
        r.title,
        r.reportedDate,
        r.sourceLabel,
        r.description,
        r.legislation.join('; '),
        r.state || 'Unspecified',
        r.contentType,
        r.isJournalistOrNewsMedia ? 'Yes' : 'No'
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sflc-free-speech-tracker-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${fmtNum(tableFilteredRecords.length)} filtered records as CSV`);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.title.trim() || !reportForm.sourceLabel.trim() || !reportForm.description.trim()) {
      return;
    }
    const newRecord: ContentBlock = {
      id: `FST-${String(records.length + 1).padStart(4, '0')}`,
      platform: reportForm.platform,
      contentType: reportForm.contentType,
      reportedDate: reportForm.reportedDate || '2026-12-17',
      legislation: [reportForm.legislation],
      state: reportForm.state,
      title: reportForm.title.trim(),
      description: reportForm.description.trim(),
      sourceLabel: reportForm.sourceLabel.trim(),
      sourceUrl: 'https://freespeech.sflc.in/content-block',
      issueCategory: reportForm.isJournalistOrNewsMedia
        ? 'Takedown Notices to Digital Rights & News Outlets'
        : 'Expedited State Police Cyber Cell Removal Orders',
      keywords: reportForm.isJournalistOrNewsMedia
        ? ['Journalist', 'News', 'Notice', 'Restricted', reportForm.platform]
        : ['Notice', 'Restricted', 'Community Report', reportForm.platform],
      isJournalistOrNewsMedia: reportForm.isJournalistOrNewsMedia
    };
    setRecords((prev) => [newRecord, ...prev]);
    setReportModalOpen(false);
    setReportForm((prev) => ({
      ...prev,
      title: '',
      sourceLabel: '',
      description: '',
      isJournalistOrNewsMedia: false
    }));
    setPage(1);
    showToast(`Added ${newRecord.id} to documented records`);
  };

  const jumpToTableWithSearch = (term: string) => {
    setTableFilters((prev) => ({ ...prev, search: term }));
    setPage(1);
    recordsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    showToast(`Filtered table for "${term}"`);
  };

  const SortIndicator: React.FC<{ field: SortField }> = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown size={12} className="opacity-45 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={12} className="text-[#7EB4E2] shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-[#7EB4E2] shrink-0" />
    );
  };

  /* ==========================================================================
     RENDER
     ========================================================================== */

  return (
    <div className="min-h-screen flex flex-col bg-[#E1E0D8] text-[#121417] font-sans antialiased selection:bg-[#195CA5] selection:text-white">
      {/* Load Editorial Typography (Merriweather, Roboto Slab, Inter, JetBrains Mono) */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Merriweather:wght@700;900&family=Roboto+Slab:wght@800;900&display=swap');
        .font-editorial { font-family: 'Merriweather', Georgia, Cambria, serif; }
        .font-masthead { font-family: 'Roboto Slab', 'Merriweather', Georgia, serif; }
        .font-mono-num { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace; font-variant-numeric: tabular-nums; }
      `}</style>

      {/* ====================================================================
          1. EDITORIAL MASTHEAD & CONTAINER-ALIGNED BLACK NAVIGATION BAR
          ==================================================================== */}
      <header className="w-full bg-[#E1E0D8] pt-5">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
          {/* Top Container-Width Thick Black Rule */}
          <div className="w-full h-[4px] bg-[#000000]" />

          {/* Logo + Current Date Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 pb-1">
            <a href="#top" className="inline-flex items-center focus:outline-none">
              <SflcLogo className="h-7 sm:h-8 w-auto" />
            </a>
            <div className="text-xs sm:text-[13.5px] font-bold text-[#121417]">
              {getTodayFormatted()}
            </div>
          </div>

          {/* Heavy Newspaper Masthead */}
          <div className="pb-2.5">
            <h1 className="font-masthead text-[34px] sm:text-[58px] lg:text-[84px] font-black tracking-[0.025em] text-[#0D0F12] text-center leading-[0.96] uppercase">
              FREE SPEECH TRACKER
            </h1>
          </div>

          {/* Container-Aligned Black Navigation Bar */}
          <nav
            aria-label="Primary navigation"
            className="w-full bg-[#000000] text-white flex items-stretch justify-between min-h-[46px]"
          >
            {/* Mobile menu toggle */}
            <div className="md:hidden flex items-center px-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((o) => !o)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#444444] text-xs font-medium text-[#E1E0D8] hover:bg-[#1A1A1A]"
              >
                <Menu size={16} />
                Menu
              </button>
            </div>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center gap-1 px-4 text-[13.5px] font-semibold">
              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: 'About SFLC.IN Free Speech Tracker',
                    body: 'Software Freedom Law Center, India (SFLC.IN) is a donor-supported legal services organization bringing together lawyers, policy analysts, and technologists to protect freedom in the digital world. This public tracker documents content blocks across India.'
                  })
                }
                className="px-3.5 py-2.5 text-[#F2F1EC] hover:text-white hover:bg-[#1A1A1A] transition-colors"
              >
                About
              </button>

              {/* Stories Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setStoriesOpen((o) => !o)}
                  aria-expanded={storiesOpen}
                  className="inline-flex items-center gap-1 px-3.5 py-2.5 text-[#F2F1EC] hover:text-white hover:bg-[#1A1A1A] transition-colors"
                >
                  Stories
                  <ChevronDown size={13} className={`transition-transform ${storiesOpen ? 'rotate-180' : ''}`} />
                </button>
                {storiesOpen && (
                  <div className="absolute left-0 mt-0 w-52 bg-[#1A1A1A] border border-[#333333] shadow-lg py-1 z-50">
                    {[
                      { label: 'Content Blocking in India', active: true },
                      { label: 'Internet Shutdowns Tracker', active: false },
                      { label: 'Platform Transparency Briefs', active: false }
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setStoriesOpen(false);
                          if (!item.active) {
                            setInfoModal({
                              title: item.label,
                              body: `You are currently viewing the Content Blocking in India dashboard. "${item.label}" is part of SFLC.IN's broader digital rights documentation suite.`
                            });
                          }
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs hover:bg-[#2A2A2A] ${
                          item.active ? 'text-[#7EB4E2] font-semibold' : 'text-[#E1E0D8]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: 'Case Studies',
                    body: 'Explore in-depth legal analyses of Section 69A blocking orders, Section 79(3)(b) intermediary notices, and judicial rulings shaping online speech in India.'
                  })
                }
                className="px-3.5 py-2.5 text-[#F2F1EC] hover:text-white hover:bg-[#1A1A1A] transition-colors"
              >
                Case Studies
              </button>

              <a
                href="#footer-contact"
                className="px-3.5 py-2.5 text-[#F2F1EC] hover:text-white hover:bg-[#1A1A1A] transition-colors"
              >
                Contact Us
              </a>

              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: 'Support Digital Rights Research',
                    body: 'SFLC.IN is a not-for-profit legal services organization. Contributions help sustain independent monitoring, RTI filings, and public-interest litigation defending free expression.'
                  })
                }
                className="ml-2 px-3.5 py-1 border border-[#8E8E8E] text-[#F2F1EC] hover:border-white hover:text-white text-[13px] font-semibold transition-colors"
              >
                Donate
              </button>
            </div>

            {/* Flush Right Full-Height Red REPORT A BAN CTA */}
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="inline-flex items-center justify-center bg-[#C90000] hover:bg-[#A30000] text-white px-6 sm:px-8 text-xs sm:text-[13px] font-bold tracking-wider uppercase transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
            >
              REPORT A BAN
            </button>
          </nav>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="md:hidden bg-[#121417] border-t border-[#2A2A2A] px-4 py-3 flex flex-col gap-1 text-sm">
              {['About', 'Stories', 'Case Studies', 'Contact Us', 'Donate'].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (item === 'Contact Us') {
                      document.getElementById('footer-contact')?.scrollIntoView({ behavior: 'smooth' });
                    } else {
                      setInfoModal({
                        title: item,
                        body: `SFLC.IN Free Speech Tracker — ${item}. Explore the live Content Blocking in India dashboard below.`
                      });
                    }
                  }}
                  className="text-left px-3 py-2 text-[#E1E0D8] hover:bg-[#242424]"
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* ====================================================================
          MAIN DASHBOARD CONTAINER (MAX 1280px)
          ==================================================================== */}
      <main id="top" className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-8 space-y-6">
        {/* 3. PAGE INTRODUCTION */}
        <section
          aria-labelledby="page-heading"
          className="flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div>
            <h2
              id="page-heading"
              className="font-editorial text-2xl sm:text-[32px] font-black text-[#121417] leading-tight tracking-tight"
            >
              Content blocking in India
            </h2>
            <p className="mt-1.5 text-sm sm:text-[15px] text-[#454A50] max-w-2xl">
              A public tracker of content blocks in India, across platforms, laws and time periods.
            </p>
            <p className="mt-1 text-xs text-[#5F646B]">
              Illustrative prototype data — verify figures and records before publication
            </p>
          </div>

          {/* Dedicated Quick-Jump to Journalists & News Media Records */}
          <button
            type="button"
            onClick={jumpToJournalistsTable}
            className="self-start md:self-auto group inline-flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-[#195CA5] bg-[#D0CFC6] hover:bg-[#195CA5] text-[#121417] hover:text-white transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-[#195CA5] focus:ring-offset-2 focus:ring-offset-[#E1E0D8]"
          >
            <Newspaper size={16} className="text-[#195CA5] group-hover:text-white shrink-0" />
            <span className="text-xs sm:text-[13px] font-bold tracking-tight">
              Journalists &amp; News Media
            </span>
            <span className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#195CA5] text-white group-hover:bg-white/20">
              {fmtNum(journalistMediaCount)}
            </span>
            <ArrowDownRight
              size={15}
              className="text-[#195CA5] group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5 shrink-0"
            />
          </button>
        </section>

        {/* ==================================================================
            4. GLOBAL FILTER CARD
            ================================================================== */}
        <section
          aria-label="Global dashboard filters"
          className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-4 sm:p-5 space-y-4"
        >
          {/* Top row: Platform label + Reset filters button */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#454A50]">
              Filter by platform
            </span>
            <button
              type="button"
              onClick={resetGlobalFilters}
              disabled={!hasActiveGlobalFilters}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded border text-xs font-semibold transition-colors ${
                hasActiveGlobalFilters
                  ? 'bg-[#C4C3BA] border-[#8E8D84] text-[#121417] hover:bg-[#B8B7AE]'
                  : 'bg-[#D6D5CD] border-[#B1B0A7] text-[#7A7D82] cursor-not-allowed'
              }`}
            >
              <RotateCcw size={12} />
              Reset filters
            </button>
          </div>

          {/* A. Selectable Platform Buttons with Dynamic Faceted Counts */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Platform filter">
            <button
              type="button"
              onClick={() => {
                setGlobalFilters((f) => ({ ...f, platform: 'All Platforms' }));
                setPage(1);
              }}
              aria-pressed={globalFilters.platform === 'All Platforms'}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs sm:text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#195CA5] ${
                globalFilters.platform === 'All Platforms'
                  ? 'bg-[#195CA5] border-[#195CA5] text-white font-semibold'
                  : 'bg-[#DFDED6] border-[#B1B0A7] text-[#121417] hover:bg-[#D7D6CE]'
              }`}
            >
              <Globe size={14} />
              <span>All Platforms</span>
              <span
                className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded font-semibold ${
                  globalFilters.platform === 'All Platforms'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#C8C7BE] text-[#121417]'
                }`}
              >
                {fmtNum(recordsForPlatformFacet.length)}
              </span>
            </button>

            {PLATFORMS.map((plat) => {
              const selected = globalFilters.platform === plat;
              const badge = PLATFORM_BADGE_STYLES[plat];
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => {
                    setGlobalFilters((f) => ({
                      ...f,
                      platform: f.platform === plat ? 'All Platforms' : plat
                    }));
                    setPage(1);
                  }}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs sm:text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#195CA5] ${
                    selected
                      ? 'bg-[#195CA5] border-[#195CA5] text-white font-semibold'
                      : 'bg-[#DFDED6] border-[#B1B0A7] text-[#121417] hover:bg-[#D7D6CE]'
                  }`}
                >
                  <PlatformIcon platform={plat} size={15} />
                  <span>{plat}</span>
                  <span
                    className="font-mono-num text-[11px] px-1.5 py-0.5 rounded font-semibold border"
                    style={
                      selected
                        ? {
                            backgroundColor: 'rgba(255,255,255,0.2)',
                            color: '#FFFFFF',
                            borderColor: 'rgba(255,255,255,0.35)'
                          }
                        : {
                            backgroundColor: badge.bg,
                            color: badge.text,
                            borderColor: badge.border
                          }
                    }
                  >
                    {fmtNum(platformFacetCounts[plat] ?? 0)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* B. Legislation Dropdown + C. Date Range + D. Active Filter Scope */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-[#B1B0A7] items-end">
            {/* Legislation Searchable Dropdown */}
            <div className="md:col-span-4 space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#454A50]">
                Filter by legislation
              </label>
              <LegislationDropdown
                value={globalFilters.legislation}
                onChange={(val) => {
                  setGlobalFilters((f) => ({ ...f, legislation: val }));
                  setPage(1);
                }}
                counts={legislationFacetCounts}
                totalCount={recordsForLegislationFacet.length}
              />
            </div>

            {/* Date Range Selector */}
            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="global-date-range"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#454A50]"
              >
                Date range
              </label>
              <div className="relative flex items-center">
                <Calendar size={15} className="absolute left-3 text-[#454A50] pointer-events-none" />
                <select
                  id="global-date-range"
                  value={globalFilters.datePreset}
                  onChange={(e) => {
                    setGlobalFilters((f) => ({
                      ...f,
                      datePreset: e.target.value as GlobalFilters['datePreset']
                    }));
                    setPage(1);
                  }}
                  className="w-full appearance-none pl-9 pr-8 py-2 rounded border border-[#B1B0A7] bg-[#DFDED6] text-sm font-medium text-[#121417] hover:border-[#8C8B82] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                >
                  <option value="All years">All years</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="2023">2023</option>
                  <option value="2022">2022</option>
                  <option value="2021">2021</option>
                  <option value="Custom">Custom date range</option>
                </select>
                <ChevronDown size={15} className="absolute right-2.5 text-[#454A50] pointer-events-none" />
              </div>
            </div>

            {/* Active Filter Scope Chips */}
            <div className="md:col-span-5 space-y-1">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#454A50]">
                Active filter scope
              </span>
              <div className="min-h-[38px] flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#B1B0A7] bg-[#C8C7BE]">
                {!hasActiveGlobalFilters ? (
                  <span className="text-xs text-[#454A50]">
                    All Platforms · All Legislation · All Years
                  </span>
                ) : (
                  <>
                    {globalFilters.platform !== 'All Platforms' && (
                      <span className="inline-flex items-center gap-1 bg-[#195CA5] text-white text-xs font-medium px-2 py-0.5 rounded">
                        Platform: {globalFilters.platform}
                        <button
                          type="button"
                          aria-label="Remove platform filter"
                          onClick={() => setGlobalFilters((f) => ({ ...f, platform: 'All Platforms' }))}
                          className="hover:bg-white/20 rounded p-0.5"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    )}
                    {globalFilters.legislation !== 'All Legislation' && (
                      <span className="inline-flex items-center gap-1 bg-[#195CA5] text-white text-xs font-medium px-2 py-0.5 rounded">
                        Legislation: {globalFilters.legislation}
                        <button
                          type="button"
                          aria-label="Remove legislation filter"
                          onClick={() => setGlobalFilters((f) => ({ ...f, legislation: 'All Legislation' }))}
                          className="hover:bg-white/20 rounded p-0.5"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    )}
                    {globalFilters.datePreset !== 'All years' && (
                      <span className="inline-flex items-center gap-1 bg-[#195CA5] text-white text-xs font-medium px-2 py-0.5 rounded">
                        Period:{' '}
                        {globalFilters.datePreset === 'Custom'
                          ? `${globalFilters.customFrom || 'Start'} → ${globalFilters.customTo || 'End'}`
                          : globalFilters.datePreset}
                        <button
                          type="button"
                          aria-label="Remove date filter"
                          onClick={() =>
                            setGlobalFilters((f) => ({
                              ...f,
                              datePreset: 'All years',
                              customFrom: '',
                              customTo: ''
                            }))
                          }
                          className="hover:bg-white/20 rounded p-0.5"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Custom Date Inputs (visible only when Custom date range is chosen) */}
          {globalFilters.datePreset === 'Custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#B1B0A7]">
              <div className="flex items-center gap-2">
                <label htmlFor="custom-from" className="text-xs font-semibold text-[#454A50]">
                  From
                </label>
                <input
                  id="custom-from"
                  type="date"
                  value={globalFilters.customFrom}
                  onChange={(e) => setGlobalFilters((f) => ({ ...f, customFrom: e.target.value }))}
                  className="px-2.5 py-1.5 text-xs rounded border border-[#B1B0A7] bg-[#DFDED6] text-[#121417] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="custom-to" className="text-xs font-semibold text-[#454A50]">
                  To
                </label>
                <input
                  id="custom-to"
                  type="date"
                  value={globalFilters.customTo}
                  onChange={(e) => setGlobalFilters((f) => ({ ...f, customTo: e.target.value }))}
                  className="px-2.5 py-1.5 text-xs rounded border border-[#B1B0A7] bg-[#DFDED6] text-[#121417] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                />
              </div>
            </div>
          )}
        </section>

        {/* ==================================================================
            5. KEY METRICS (3 HORIZONTALLY ALIGNED KPI CARDS)
            ================================================================== */}
        <section aria-label="Key metrics" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Total documented blocks */}
          <div className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded bg-[#C2C1B8] border border-[#B1B0A7] flex items-center justify-center text-[#195CA5] shrink-0">
              <Layers size={21} />
            </div>
            <div>
              <div className="font-mono-num text-3xl font-bold text-[#121417] leading-none">
                {fmtNum(kpiMetrics.total)}
              </div>
              <div className="mt-1.5 text-xs font-medium text-[#454A50]">
                Total documented blocks
              </div>
            </div>
          </div>

          {/* Card 2: Documented blocks in selected/latest year */}
          <div className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded bg-[#C2C1B8] border border-[#B1B0A7] flex items-center justify-center text-[#195CA5] shrink-0">
              <Calendar size={21} />
            </div>
            <div>
              <div className="font-mono-num text-3xl font-bold text-[#121417] leading-none">
                {fmtNum(kpiMetrics.currentYearCount)}
              </div>
              <div className="mt-1.5 text-xs font-medium text-[#454A50]">
                Documented blocks in {kpiMetrics.targetYear}
              </div>
            </div>
          </div>

          {/* Card 3: Year-over-year percentage change + sparkline */}
          <div className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-5 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                {kpiMetrics.yoyPct !== null && kpiMetrics.yoyPct >= 0 ? (
                  <TrendingUp size={18} className="text-[#195CA5]" />
                ) : (
                  <TrendingDown size={18} className="text-[#454A50]" />
                )}
                <span className="font-mono-num text-3xl font-bold text-[#195CA5] leading-none">
                  {kpiMetrics.yoyPct === null
                    ? 'N/A'
                    : `${kpiMetrics.yoyPct >= 0 ? '+' : ''}${kpiMetrics.yoyPct.toFixed(1)}%`}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-medium text-[#454A50]">
                Year-over-year ({kpiMetrics.prevYear}–{kpiMetrics.targetYear})
              </div>
            </div>

            <div className="w-28 h-12 shrink-0" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={kpiMetrics.sparkData} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#195CA5"
                    strokeWidth={2}
                    fill="#195CA5"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* ==================================================================
            6. DOCUMENTED CONTENT BLOCKS OVER TIME (SINGLE BLUE SERIES)
            ================================================================== */}
        <section
          aria-labelledby="timeseries-heading"
          className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#B1B0A7]">
            <div>
              <h3
                id="timeseries-heading"
                className="font-editorial text-lg sm:text-xl font-bold text-[#121417]"
              >
                Documented content blocks over time
              </h3>
              <p className="text-xs text-[#454A50] mt-0.5">
                Single series · Unique documented records matching active filters
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Granularity segmented control */}
              <div
                role="group"
                aria-label="Timeframe granularity"
                className="inline-flex rounded border border-[#B1B0A7] bg-[#C5C4BA] p-0.5"
              >
                {(['Yearly', 'Quarterly', 'Monthly'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    aria-pressed={granularity === g}
                    className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                      granularity === g
                        ? 'bg-[#195CA5] text-white'
                        : 'text-[#454A50] hover:text-[#121417]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              {/* Chart / Table toggle */}
              <div
                role="group"
                aria-label="Visualization mode"
                className="inline-flex rounded border border-[#B1B0A7] bg-[#C5C4BA] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setTimeViewMode('Chart')}
                  aria-pressed={timeViewMode === 'Chart'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-colors ${
                    timeViewMode === 'Chart'
                      ? 'bg-[#195CA5] text-white'
                      : 'text-[#454A50] hover:text-[#121417]'
                  }`}
                >
                  <BarChart3 size={13} />
                  Chart
                </button>
                <button
                  type="button"
                  onClick={() => setTimeViewMode('Table')}
                  aria-pressed={timeViewMode === 'Table'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-colors ${
                    timeViewMode === 'Table'
                      ? 'bg-[#195CA5] text-white'
                      : 'text-[#454A50] hover:text-[#121417]'
                  }`}
                >
                  <TableIcon size={13} />
                  Table
                </button>
              </div>
            </div>
          </div>

          {timeViewMode === 'Chart' ? (
            <div className="pt-5">
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={timeSeriesData}
                    margin={{ top: 24, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid stroke="#B9B8AF" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="period"
                      tick={{ fill: '#121417', fontSize: 12, fontWeight: 500 }}
                      axisLine={{ stroke: '#9E9D94' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 'auto']}
                      allowDecimals={false}
                      tick={{ fill: '#454A50', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                      width={42}
                    />
                    <RechartsTooltip
                      cursor={false}
                      contentStyle={{
                        backgroundColor: '#121417',
                        border: '1px solid #3A3D42',
                        borderRadius: '6px',
                        color: '#F2F1EC',
                        fontSize: '12px'
                      }}
                      formatter={(val: number) => [fmtNum(val), 'Documented blocks']}
                    />
                    <Bar
                      dataKey="count"
                      name="Documented blocks"
                      fill="#195CA5"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={56}
                    >
                      <LabelList
                        dataKey="count"
                        position="top"
                        fill="#121417"
                        fontSize={12}
                        fontWeight={600}
                        fontFamily="JetBrains Mono"
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-[#454A50]">
                <span className="w-3 h-3 rounded-sm bg-[#195CA5] inline-block" />
                <span>Documented blocks</span>
              </div>
            </div>
          ) : (
            <div className="pt-4 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#242424] text-[#F2F1EC]">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-wider">
                      {granularity === 'Yearly' ? 'Year' : granularity === 'Quarterly' ? 'Quarter' : 'Month'}
                    </th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold uppercase tracking-wider">
                      Documented blocks
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {timeSeriesData.map((row, idx) => (
                    <tr
                      key={row.period}
                      className={`border-b border-[#B1B0A7] ${
                        idx % 2 === 0 ? 'bg-[#D0CFC6]' : 'bg-[#C8C7BE]'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-medium text-[#121417]">{row.period}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-semibold text-[#195CA5]">
                        {fmtNum(row.count)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ==================================================================
            7. CONTENT BLOCK CLASSIFICATION (NO BLOCKING REASONS / NO DONUT)
            ================================================================== */}
        <section aria-labelledby="classification-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="classification-heading"
              className="font-editorial text-lg sm:text-xl font-bold text-[#121417]"
            >
              Content block classification
            </h3>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Content block categories">
              {[
                { key: 'all' as const, label: 'All Content', count: classificationStats.total },
                { key: 'account' as const, label: 'Account Blocks', count: classificationStats.accounts },
                { key: 'post' as const, label: 'Post Blocks', count: classificationStats.posts },
                { key: 'url' as const, label: 'URL Blocks', count: classificationStats.urls }
              ].map((tab) => {
                const active = activeClassTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveClassTab(tab.key)}
                    className={`px-3.5 py-1.5 rounded border text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#195CA5] ${
                      active
                        ? 'bg-[#195CA5] border-[#195CA5] text-white'
                        : 'bg-[#D0CFC6] border-[#B1B0A7] text-[#121417] hover:bg-[#C6C5BC]'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="font-mono-num opacity-90">({fmtNum(tab.count)})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single Full-Width Card */}
          <div className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left side: Total blocked items */}
            <div className="lg:col-span-5 lg:pr-6 lg:border-r border-[#B1B0A7]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#454A50]">
                {activeClassDetails.title}
              </div>
              <div className="mt-1 font-mono-num text-4xl font-bold text-[#121417]">
                {fmtNum(activeClassDetails.count)}
              </div>
              <p className="mt-2 text-xs sm:text-[13px] text-[#454A50] leading-relaxed">
                {activeClassDetails.desc}
              </p>
            </div>

            {/* Right side: Horizontal stacked proportional bar */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#121417]">
                <span>Proportional distribution</span>
                <span className="font-mono-num text-[#454A50]">100% total</span>
              </div>

              {/* Stacked bar */}
              <div
                className="w-full h-5 rounded overflow-hidden flex border border-[#9E9D94] bg-[#C4C3BA]"
                role="img"
                aria-label={`Accounts ${classificationStats.accPct}%, Posts ${classificationStats.postPct}%, URLs ${classificationStats.urlPct}%`}
              >
                <div
                  style={{ width: `${classificationStats.accPct}%` }}
                  className="bg-[#195CA5] h-full transition-all duration-300"
                  title={`Accounts: ${fmtNum(classificationStats.accounts)} (${classificationStats.accPct}%)`}
                />
                <div
                  style={{ width: `${classificationStats.postPct}%` }}
                  className="bg-[#4E7DB0] h-full border-l border-[#D0CFC6] transition-all duration-300"
                  title={`Posts: ${fmtNum(classificationStats.posts)} (${classificationStats.postPct}%)`}
                />
                <div
                  style={{ width: `${classificationStats.urlPct}%` }}
                  className="bg-[#6B7280] h-full border-l border-[#D0CFC6] transition-all duration-300"
                  title={`URLs: ${fmtNum(classificationStats.urls)} (${classificationStats.urlPct}%)`}
                />
              </div>

              {/* Breakdown Legend */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    label: 'Accounts',
                    count: classificationStats.accounts,
                    pct: classificationStats.accPct,
                    color: '#195CA5'
                  },
                  {
                    label: 'Posts',
                    count: classificationStats.posts,
                    pct: classificationStats.postPct,
                    color: '#4E7DB0'
                  },
                  {
                    label: 'URLs',
                    count: classificationStats.urls,
                    pct: classificationStats.urlPct,
                    color: '#6B7280'
                  }
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded border border-[#B1B0A7] bg-[#C8C7BE] px-3 py-2 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#121417]">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-mono-num text-xs text-[#121417]">
                      <strong>{fmtNum(item.count)}</strong>{' '}
                      <span className="text-[#454A50]">({item.pct}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================
            8 & 9. STATE-WISE VIEW (LEFT) + STATE-WISE TRENDING KEYWORDS (RIGHT)
            ================================================================== */}
        <section aria-label="State-wise view and trending keywords" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT CARD — State-wise view (NO top reasons / blocking reasons) */}
          <div className="lg:col-span-7 bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-6 flex flex-col justify-between">
            <h3 className="font-editorial text-xl font-bold text-[#121417] mb-4">
              State-wise view
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center flex-1">
              <div className="sm:col-span-7">
                <IndiaChoroplethMap
                  stateCounts={stateCounts}
                  selectedState={selectedState}
                  onSelectState={(st) => setSelectedState(st)}
                />
              </div>

              <div className="sm:col-span-5 flex flex-col justify-center space-y-5">
                {/* Searchable State Dropdown */}
                <div ref={stateDropdownRef} className="relative space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#454A50]">
                    State / Union Territory
                  </label>
                  <button
                    type="button"
                    onClick={() => setStateDropdownOpen((o) => !o)}
                    aria-expanded={stateDropdownOpen}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md border border-[#8F8E86] bg-[#D5D4CC] text-sm font-medium text-[#121417] hover:border-[#5F646B] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                  >
                    <span className="truncate">{selectedState}</span>
                    <ChevronDown size={15} className="text-[#454A50] shrink-0" />
                  </button>

                  {stateDropdownOpen && (
                    <div className="absolute left-0 right-0 mt-1 z-40 rounded border border-[#9E9D94] bg-[#D8D7CF] shadow-lg overflow-hidden">
                      <div className="p-2 border-b border-[#B1B0A7]">
                        <input
                          type="text"
                          value={stateSearch}
                          onChange={(e) => setStateSearch(e.target.value)}
                          placeholder="Search state or UT..."
                          className="w-full px-2.5 py-1.5 text-xs rounded border border-[#B1B0A7] bg-[#E1E0D8] text-[#121417] placeholder:text-[#5F646B] focus:outline-none focus:ring-1 focus:ring-[#195CA5]"
                        />
                      </div>
                      <ul className="max-h-56 overflow-y-auto py-1">
                        {sortedStates.length === 0 ? (
                          <li className="px-3 py-2 text-xs text-[#454A50] text-center">
                            No matching state or UT
                          </li>
                        ) : (
                          sortedStates.map((st) => {
                            const isSelected = st === selectedState;
                            return (
                              <li
                                key={st}
                                onClick={() => {
                                  setSelectedState(st);
                                  setStateDropdownOpen(false);
                                  setStateSearch('');
                                }}
                                className={`flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#195CA5] text-white font-semibold'
                                    : 'text-[#121417] hover:bg-[#C5C4BA]'
                                }`}
                              >
                                <span className="truncate">{st}</span>
                                <span
                                  className={`font-mono-num text-[11px] ${
                                    isSelected ? 'text-white/90' : 'text-[#454A50]'
                                  }`}
                                >
                                  {fmtNum(stateCounts[st] || 0)}
                                </span>
                              </li>
                            );
                          })
                        )}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Prominent State Documented Block Count */}
                <div>
                  <div className="font-mono-num text-5xl font-bold text-[#195CA5] leading-none">
                    {fmtNum(stateCounts[selectedState] || 0)}
                  </div>
                  <p className="mt-3 text-sm text-[#454A50] leading-snug">
                    Documented content blocks in{' '}
                    <strong className="text-[#121417]">{selectedState}</strong>
                  </p>
                  <p className="mt-1.5 text-xs text-[#5A5F65]">Illustrative count</p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT CARD — State-wise Trending Keywords (3D Globe + Flat Toggle) */}
          <div className="lg:col-span-5 bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-editorial text-xl font-bold text-[#121417]">
                Trending keywords
              </h3>
              <div className="flex items-center gap-2">
                <div
                  role="group"
                  aria-label="Keyword cloud layout"
                  className="inline-flex rounded border border-[#B1B0A7] bg-[#C5C4BA] p-0.5 text-[11px] font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => setKeywordCloudMode('globe')}
                    aria-pressed={keywordCloudMode === 'globe'}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      keywordCloudMode === 'globe'
                        ? 'bg-[#195CA5] text-white'
                        : 'text-[#454A50] hover:text-[#121417]'
                    }`}
                  >
                    Globe
                  </button>
                  <button
                    type="button"
                    onClick={() => setKeywordCloudMode('flat')}
                    aria-pressed={keywordCloudMode === 'flat'}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      keywordCloudMode === 'flat'
                        ? 'bg-[#195CA5] text-white'
                        : 'text-[#454A50] hover:text-[#121417]'
                    }`}
                  >
                    Flat
                  </button>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-[#DCE8F6] text-[#195CA5] text-xs font-semibold border border-[#BDD3EC]">
                  {selectedState}
                </span>
              </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center">
              {stateKeywords.styled.length === 0 ? (
                <div className="w-full py-10 text-center rounded border border-dashed border-[#A6A59C] px-4">
                  <p className="text-sm font-medium text-[#121417]">No keywords available</p>
                  <p className="text-xs text-[#454A50] mt-1">
                    No documented records match {selectedState} under the current global filters.
                  </p>
                </div>
              ) : (
                <>
                  {keywordCloudMode === 'globe' ? (
                    <KeywordGlobeCloud
                      keywords={stateKeywords.styled}
                      selectedState={selectedState}
                      onHoverKeyword={setHoveredKeyword}
                      onSelectKeyword={jumpToTableWithSearch}
                    />
                  ) : (
                    /* Flat oval typographic word cloud */
                    <div
                      className="w-full py-4 flex flex-col items-center justify-center gap-y-1.5 select-none"
                      aria-hidden="true"
                    >
                      {stateKeywords.rows.map((row, rIdx) => (
                        <div
                          key={`kw-row-${rIdx}`}
                          className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1 leading-none"
                        >
                          {row.map((kw) => (
                            <button
                              key={kw.word}
                              type="button"
                              onMouseEnter={() => setHoveredKeyword({ word: kw.word, count: kw.count })}
                              onMouseLeave={() => setHoveredKeyword(null)}
                              onFocus={() => setHoveredKeyword({ word: kw.word, count: kw.count })}
                              onBlur={() => setHoveredKeyword(null)}
                              onClick={() => jumpToTableWithSearch(kw.word)}
                              title={`${kw.word}: ${kw.count} mentions in ${selectedState}`}
                              className="transition-opacity hover:opacity-70 focus:outline-none focus:underline tracking-tight"
                              style={{
                                fontSize: `${kw.fontSize}px`,
                                color: kw.color,
                                fontWeight: kw.fontWeight,
                                lineHeight: 1.12
                              }}
                            >
                              {kw.word}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Accessible text alternative for screen readers */}
                  <ol className="sr-only">
                    {stateKeywords.sortedRaw.map((kw) => (
                      <li key={kw.word}>
                        {kw.word}: {kw.count} documented occurrences in {selectedState}
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#5A5F65] min-h-[20px]">
              {hoveredKeyword ? (
                <span>
                  <strong className="text-[#121417]">{hoveredKeyword.word}</strong> ·{' '}
                  <span className="font-mono-num font-semibold text-[#195CA5]">
                    {hoveredKeyword.count}
                  </span>{' '}
                  mentions in {selectedState} (click to filter table)
                </span>
              ) : (
                <span>
                  {keywordCloudMode === 'globe'
                    ? 'Click and drag to rotate globe · click any word to filter'
                    : 'Illustrative keywords · larger words = more mentions'}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* ==================================================================
            10. TRENDING TAKEDOWNS (MONTH-WISE FROM SAME DATASET)
            ================================================================== */}
        <section
          aria-labelledby="trending-heading"
          className="bg-[#D0CFC6] border border-[#B1B0A7] rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#B1B0A7]">
            <div>
              <h3
                id="trending-heading"
                className="font-editorial text-lg sm:text-xl font-bold text-[#121417]"
              >
                Trending takedowns
              </h3>
              <p className="text-xs text-[#454A50] mt-0.5">
                {currentTrendingMonthObj.full} ·{' '}
                <strong className="font-mono-num text-[#121417]">
                  {fmtNum(trendingMonthSummary.total)}
                </strong>{' '}
                documented records in selected month
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentTrendingMonthIdx <= 0}
                onClick={() =>
                  setSelectedTrendingMonth(trendingMonthsList[currentTrendingMonthIdx - 1].key)
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#B1B0A7] bg-[#DFDED6] text-xs font-semibold text-[#121417] hover:bg-[#D5D4CC] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} />
                Prev
              </button>
              <button
                type="button"
                disabled={currentTrendingMonthIdx >= trendingMonthsList.length - 1}
                onClick={() =>
                  setSelectedTrendingMonth(trendingMonthsList[currentTrendingMonthIdx + 1].key)
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#B1B0A7] bg-[#DFDED6] text-xs font-semibold text-[#121417] hover:bg-[#D5D4CC] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Month selection tabs */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select trending month">
            {trendingMonthsList.map((m) => {
              const active = m.key === selectedTrendingMonth;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTrendingMonth(m.key)}
                  className={`px-3 py-1 rounded border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#195CA5] border-[#195CA5] text-white'
                      : 'bg-[#C8C7BE] border-[#B1B0A7] text-[#454A50] hover:text-[#121417]'
                  }`}
                >
                  {m.short}
                </button>
              );
            })}
          </div>

          {/* Three equal-sized issue cards */}
          {trendingMonthSummary.topIssues.length === 0 ? (
            <div className="rounded border border-dashed border-[#A6A59C] bg-[#C8C7BE] p-6 text-center text-sm text-[#454A50]">
              No documented records found for {currentTrendingMonthObj.full} under the current global filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {trendingMonthSummary.topIssues.map((issue, idx) => (
                <article
                  key={issue.title}
                  className="rounded border border-[#B1B0A7] bg-[#C8C7BE] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#195CA5]">
                        #{idx + 1} Most Documented
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#D8D7CF] border border-[#B1B0A7] text-[#121417]">
                        {issue.legislations.join(', ')}
                      </span>
                    </div>

                    <h4 className="font-editorial text-[15px] font-bold text-[#121417] leading-snug">
                      {issue.title}
                    </h4>

                    <div className="mt-2.5 flex items-baseline gap-1.5">
                      <span className="font-mono-num text-2xl font-bold text-[#121417]">
                        {fmtNum(issue.count)}
                      </span>
                      <span className="text-xs text-[#454A50]">documented records</span>
                    </div>

                    <p className="mt-2 text-xs text-[#454A50] leading-relaxed line-clamp-2">
                      {issue.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#B1B0A7] flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {issue.platforms.map((p) => (
                        <span
                          key={p}
                          className="text-[10.5px] font-medium px-1.5 py-0.5 rounded bg-[#D8D7CF] border border-[#B1B0A7] text-[#454A50]"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setInspectedIssue({
                          monthLabel: currentTrendingMonthObj.full,
                          ...issue
                        })
                      }
                      className="text-xs font-semibold text-[#195CA5] hover:underline whitespace-nowrap"
                    >
                      Inspect issue →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ==================================================================
            11. DOCUMENTED RECORDS TABLE (DARK HEADER + MUTED ROWS)
            ================================================================== */}
        <section
          ref={recordsSectionRef}
          id="records-section"
          aria-labelledby="records-heading"
          className="rounded-lg border border-[#3A3A3A] overflow-hidden bg-[#242424]"
        >
          {/* Dark Table Toolbar */}
          <div className="p-4 sm:p-5 border-b border-[#3A3A3A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3
                  id="records-heading"
                  className="font-editorial text-lg sm:text-xl font-bold text-[#F2F1EC]"
                >
                  Documented records
                </h3>
                <span className="font-mono-num text-xs font-semibold px-2.5 py-0.5 rounded bg-[#363636] text-[#B8D4F5] border border-[#4D4D4D]">
                  {fmtNum(tableFilteredRecords.length)} matching
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTableFilters((f) => ({ ...f, journalistsOnly: !f.journalistsOnly }));
                    setPage(1);
                  }}
                  aria-pressed={tableFilters.journalistsOnly}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded border text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#195CA5] ${
                    tableFilters.journalistsOnly
                      ? 'bg-[#195CA5] border-[#3B82F6] text-white'
                      : 'bg-[#2E2E2E] border-[#4D4D4D] text-[#E1E0D8] hover:bg-[#3A3A3A]'
                  }`}
                >
                  <Newspaper size={13} />
                  <span>Journalists &amp; News Media</span>
                  <span
                    className={`font-mono-num text-[10.5px] px-1.5 py-0.2 rounded ${
                      tableFilters.journalistsOnly
                        ? 'bg-white/20 text-white'
                        : 'bg-[#3D3D3D] text-[#B8D4F5]'
                    }`}
                  >
                    {fmtNum(journalistMediaCount)}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={resetTableFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#4D4D4D] bg-[#2E2E2E] text-xs font-semibold text-[#E1E0D8] hover:bg-[#3A3A3A]"
                >
                  <RotateCcw size={13} />
                  Reset filters
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#195CA5] hover:bg-[#144B87] text-xs font-semibold text-white transition-colors"
                >
                  <Download size={13} />
                  Download dataset
                </button>
              </div>
            </div>

            {/* Active Journalists & News Media Banner */}
            {tableFilters.journalistsOnly && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded border border-[#2C6FB8] bg-[#19334F] text-xs text-[#E8F1FB]">
                <div className="flex items-center gap-2">
                  <Newspaper size={14} className="text-[#7EB4E2] shrink-0" />
                  <span>
                    Showing content restrictions specifically tagged for{' '}
                    <strong className="text-white">Journalists &amp; News Media</strong> (reporters,
                    newsrooms, broadcast channels, and news portals).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTableFilters((f) => ({ ...f, journalistsOnly: false }));
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 text-[#9CC7F0] hover:text-white font-semibold whitespace-nowrap"
                >
                  <X size={13} />
                  Show all records
                </button>
              </div>
            )}

            {/* Local Table Filters Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              {/* Search */}
              <div className="lg:col-span-4 relative flex items-center">
                <Search size={14} className="absolute left-3 text-[#A0A09A] pointer-events-none" />
                <input
                  type="text"
                  value={tableFilters.search}
                  onChange={(e) => {
                    setTableFilters((f) => ({ ...f, search: e.target.value }));
                    setPage(1);
                  }}
                  aria-label="Search documented records"
                  placeholder="Search account, post, URL, platform or source..."
                  className="w-full pl-9 pr-3 py-2 rounded border border-[#444444] bg-[#2E2E2E] text-xs sm:text-sm text-[#F2F1EC] placeholder:text-[#999993] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                />
              </div>

              {/* Content Type Dropdown */}
              <div className="lg:col-span-2 relative flex items-center">
                <select
                  aria-label="Filter table by content type"
                  value={tableFilters.contentType}
                  onChange={(e) => {
                    setTableFilters((f) => ({
                      ...f,
                      contentType: e.target.value as TableLocalFilters['contentType']
                    }));
                    setPage(1);
                  }}
                  className="w-full appearance-none px-3 py-2 pr-7 rounded border border-[#444444] bg-[#2E2E2E] text-xs sm:text-sm text-[#F2F1EC] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                >
                  <option value="all">All content types</option>
                  <option value="account">Account</option>
                  <option value="post">Post</option>
                  <option value="url">URL</option>
                </select>
                <ChevronDown size={14} className="absolute right-2.5 text-[#A0A09A] pointer-events-none" />
              </div>

              {/* Legislation Dropdown with Dynamic Counts */}
              <div className="lg:col-span-2">
                <LegislationDropdown
                  dark
                  label="Filter table by legislation"
                  value={tableFilters.legislation}
                  onChange={(val) => {
                    setTableFilters((f) => ({ ...f, legislation: val }));
                    setPage(1);
                  }}
                  counts={tableLegislationCounts}
                  totalCount={globalFilteredRecords.length}
                />
              </div>

              {/* From Date */}
              <div className="lg:col-span-2">
                <input
                  type="date"
                  aria-label="Filter from date"
                  value={tableFilters.fromDate}
                  onChange={(e) => {
                    setTableFilters((f) => ({ ...f, fromDate: e.target.value }));
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded border border-[#444444] bg-[#2E2E2E] text-xs sm:text-sm text-[#F2F1EC] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                />
              </div>

              {/* To Date */}
              <div className="lg:col-span-2">
                <input
                  type="date"
                  aria-label="Filter to date"
                  value={tableFilters.toDate}
                  onChange={(e) => {
                    setTableFilters((f) => ({ ...f, toDate: e.target.value }));
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded border border-[#444444] bg-[#2E2E2E] text-xs sm:text-sm text-[#F2F1EC] focus:outline-none focus:ring-2 focus:ring-[#195CA5]"
                />
              </div>
            </div>
          </div>

          {/* Horizontally Scrollable Table Container with Sticky Header */}
          <div className="w-full overflow-x-auto max-h-[560px]">
            <table className="w-full min-w-[1060px] border-collapse text-left text-xs sm:text-[13px]">
              <thead className="sticky top-0 z-10 bg-[#1B1B1B] text-[#E1E0D8] border-b border-[#3D3D3D]">
                <tr>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-14">
                    S. No.
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-36">
                    <button
                      type="button"
                      onClick={() => handleSort('platform')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Platform <SortIndicator field="platform" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-44">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Account / Post / URL <SortIndicator field="title" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-28">
                    <button
                      type="button"
                      onClick={() => handleSort('reportedDate')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Reported Date <SortIndicator field="reportedDate" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-44">
                    <button
                      type="button"
                      onClick={() => handleSort('sourceLabel')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Source / Reference <SortIndicator field="sourceLabel" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px]">
                    Description
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-36">
                    Legislation
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-32">
                    <button
                      type="button"
                      onClick={() => handleSort('state')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      State / UT <SortIndicator field="state" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3 font-semibold uppercase tracking-wider text-[11px] w-24">
                    <button
                      type="button"
                      onClick={() => handleSort('contentType')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Type <SortIndicator field="contentType" />
                    </button>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#B1B0A7]">
                {paginatedRecords.length === 0 ? (
                  <tr className="bg-[#D0CFC6]">
                    <td colSpan={9} className="px-6 py-10 text-center text-[#454A50]">
                      <div className="font-semibold text-[#121417]">No matching records found</div>
                      <p className="text-xs mt-1">
                        Try clearing your table search or resetting the global filters above.
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map((rec, idx) => {
                    const serial = (safePage - 1) * pageSize + idx + 1;
                    return (
                      <tr
                        key={rec.id}
                        className={`${
                          idx % 2 === 0 ? 'bg-[#D0CFC6]' : 'bg-[#C8C7BE]'
                        } hover:bg-[#BEBEB4] transition-colors text-[#121417]`}
                      >
                        <td className="px-3.5 py-3 font-mono-num text-[#454A50]">{serial}</td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 font-semibold">
                            <PlatformIcon platform={rec.platform} size={15} />
                            {rec.platform}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 font-mono-num text-xs max-w-[180px] truncate" title={rec.title}>
                          {rec.title}
                        </td>
                        <td className="px-3.5 py-3 font-mono-num whitespace-nowrap text-[#121417]">
                          {formatDateEditorial(rec.reportedDate)}
                        </td>
                        <td className="px-3.5 py-3">
                          <a
                            href={rec.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              e.preventDefault();
                              setInspectedRecord(rec);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[#195CA5] hover:underline"
                          >
                            <span className="truncate max-w-[155px]">{rec.sourceLabel}</span>
                            <ExternalLink size={12} className="shrink-0" />
                          </a>
                        </td>
                        <td className="px-3.5 py-3 max-w-[270px]">
                          <p className="truncate text-[#454A50]" title={rec.description}>
                            {rec.description}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setInspectedRecord(rec)}
                              className="text-[11px] font-semibold text-[#195CA5] hover:underline"
                            >
                              View details
                            </button>
                            {rec.isJournalistOrNewsMedia && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#DCE8F6] border border-[#AFC8E4] text-[#195CA5] text-[10px] font-bold">
                                <Newspaper size={10} />
                                Journalists &amp; News Media
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="flex flex-wrap gap-1">
                            {rec.legislation.map((leg) => (
                              <span
                                key={leg}
                                className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#DFDED6] border border-[#B1B0A7] text-[#121417] whitespace-nowrap"
                              >
                                {leg}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-[#121417]">
                          {rec.state || '—'}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span className="uppercase font-mono-num text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-[#B8B7AE] text-[#121417]">
                            {rec.contentType}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Dark Pagination Footer */}
          <div className="px-4 py-3 bg-[#1F1F1F] border-t border-[#3A3A3A] flex flex-wrap items-center justify-between gap-3 text-xs text-[#D0CFC6]">
            <div className="font-mono-num">
              Showing{' '}
              <strong className="text-white">
                {tableFilteredRecords.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, tableFilteredRecords.length)}
              </strong>{' '}
              of <strong className="text-white">{fmtNum(tableFilteredRecords.length)}</strong> records
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <label htmlFor="rows-per-page" className="text-[#A8A7A0]">
                  Rows:
                </label>
                <select
                  id="rows-per-page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="bg-[#2E2E2E] border border-[#4A4A4A] rounded px-2 py-1 text-xs font-mono-num text-white focus:outline-none focus:ring-1 focus:ring-[#195CA5]"
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(1)}
                  aria-label="First page"
                  className="p-1.5 rounded border border-[#444444] bg-[#2B2B2B] hover:bg-[#3A3A3A] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronsLeft size={14} />
                </button>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="p-1.5 rounded border border-[#444444] bg-[#2B2B2B] hover:bg-[#3A3A3A] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2.5 font-mono-num text-xs text-white">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                  className="p-1.5 rounded border border-[#444444] bg-[#2B2B2B] hover:bg-[#3A3A3A] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(totalPages)}
                  aria-label="Last page"
                  className="p-1.5 rounded border border-[#444444] bg-[#2B2B2B] hover:bg-[#3A3A3A] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ====================================================================
          12. EDITORIAL FOOTER (MATCHING SFLC.IN DESIGN & CC BY-NC-SA BADGE)
          ==================================================================== */}
      <footer id="footer-contact" className="w-full bg-[#E1E0D8] mt-8 pb-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
          {/* Container-width black top rule */}
          <div className="w-full h-[2px] bg-[#121417] mb-8" />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-6">
            {/* Column 1: About us */}
            <div className="md:col-span-5 space-y-3.5">
              <h4 className="text-[15px] font-bold text-[#121417]">About us</h4>
              <p className="text-xs sm:text-[12.5px] text-[#454A50] leading-relaxed">
                <strong className="text-[#121417]">SFLC.IN</strong> is a donor supported legal services
                organization that brings together lawyers, policy analysts, students, and technologists
                to protect freedom in the digital world.{' '}
                <strong className="text-[#121417]">SFLC.IN</strong> promotes innovation and open access
                to knowledge by helping developers make great Free and Open Source Software, protect
                privacy and civil liberties for citizens in the digital world by educating and providing
                free legal advice and help policy makers make informed and just decisions with the use
                and adoption of technology.
              </p>
              <p className="text-xs sm:text-[12.5px] text-[#454A50] leading-relaxed">
                In special Consultative Status with the Economic and Social Council of the United Nations
                (ECOSOC).
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {['Facebook', 'X / Twitter', 'LinkedIn', 'Mastodon', 'Instagram'].map((network) => (
                  <a
                    key={network}
                    href="#top"
                    onClick={(e) => {
                      e.preventDefault();
                      showToast(`Opening SFLC.IN on ${network}`);
                    }}
                    className="px-2.5 py-1.5 rounded border border-[#9E9D94] bg-[#DCDAD1] hover:border-[#121417] text-[11px] font-medium text-[#121417] transition-colors"
                  >
                    {network}
                  </a>
                ))}
              </div>
            </div>

            {/* Column 2: Sitemap */}
            <div className="md:col-span-3 md:pl-6 space-y-3.5">
              <h4 className="text-[15px] font-bold text-[#121417]">Sitemap</h4>
              <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#454A50] font-medium">
                {['Home', 'About', 'Stories', 'Case Studies', 'Contact Us', 'Donate'].map((link) => (
                  <li key={link}>
                    <button
                      type="button"
                      onClick={() => {
                        if (link === 'Home') window.scrollTo({ top: 0, behavior: 'smooth' });
                        else
                          setInfoModal({
                            title: link,
                            body: `SFLC.IN Free Speech Tracker — ${link} section.`
                          });
                      }}
                      className="hover:text-[#195CA5] hover:underline"
                    >
                      {link}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Contact us & Newsletter Box */}
            <div className="md:col-span-4 space-y-3.5">
              <h4 className="text-[15px] font-bold text-[#121417]">Contact us</h4>
              <div className="space-y-2 text-xs sm:text-[12.5px] text-[#454A50] leading-relaxed">
                <p>
                  Software Freedom Law Center, India
                  <br />
                  K-9, 2nd Floor, Birbal Road, Jangpura Extension,
                  <br />
                  New Delhi, India - 110014
                </p>
                <p className="font-semibold text-[#195CA5]">Phone: +91-11-43587126</p>
                <p className="font-semibold text-[#195CA5]">Email: mail@sflc.in | press@sflc.in</p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setNewsletterEmail('');
                  showToast('Subscribed to SFLC.IN Free Speech Tracker newsletter');
                }}
                className="border border-[#6E6D66] bg-[#D0CFC6] p-4 space-y-3"
              >
                <div className="text-xs font-bold uppercase tracking-wide text-[#121417]">
                  SUBSCRIBE TO OUR NEWSLETTER
                </div>
                <p className="text-[11.5px] text-[#454A50] leading-snug">
                  To remain abreast of all things policy, digital rights, and our work. Click to go on
                  our newsletter platform and subscribe.
                </p>
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address (optional)"
                  aria-label="Email address for newsletter"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#9E9D94] bg-[#E1E0D8] text-[#121417] focus:outline-none focus:ring-1 focus:ring-[#195CA5]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#242424] hover:bg-[#000000] text-white text-xs font-bold tracking-wider uppercase transition-colors"
                >
                  SUBSCRIBE
                </button>
              </form>
            </div>
          </div>

          {/* Right-Aligned Official CC BY-NC-SA License Badge */}
          <div className="flex justify-end pb-5">
            <a
              href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
              target="_blank"
              rel="noopener noreferrer"
              title="Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International"
              className="inline-block hover:opacity-90 transition-opacity"
            >
              <CcByNcSaBadge className="h-9 w-auto" />
            </a>
          </div>

          {/* Bottom Hairline & Legal / Copyright Row */}
          <div className="pt-4 border-t border-[#B1B0A7] flex flex-wrap items-center justify-between gap-4 text-xs text-[#454A50]">
            <div className="flex flex-wrap items-center gap-5 font-semibold text-[#121417]">
              {['Privacy Policy', 'Terms & Conditions', 'Refund Policy'].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    setInfoModal({
                      title: item,
                      body: `SFLC.IN ${item}: All public tracker datasets are shared for non-commercial research and public-interest reporting under CC BY-NC-SA 4.0.`
                    })
                  }
                  className="hover:text-[#195CA5] hover:underline"
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="font-semibold text-[#121417]">
              SFLC.IN © 2024 Software Freedom Law Center, India
            </div>
          </div>
        </div>
      </footer>

      {/* ====================================================================
          MODALS (REPORT A BAN, RECORD INSPECTOR, ISSUE DETAIL, INFO)
          ==================================================================== */}

      {/* Report a Ban Modal */}
      {reportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-lg border border-[#9E9D94] bg-[#D0CFC6] text-[#121417] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#242424] text-white flex items-center justify-between">
              <h3 id="report-modal-title" className="font-editorial text-base font-bold">
                Report a Content Block or Ban
              </h3>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="p-5 space-y-3.5 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Platform</label>
                  <select
                    value={reportForm.platform}
                    onChange={(e) =>
                      setReportForm((f) => ({
                        ...f,
                        platform: e.target.value as ContentBlock['platform']
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Content Type</label>
                  <select
                    value={reportForm.contentType}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, contentType: e.target.value as ContentType }))
                    }
                    className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                  >
                    <option value="post">Post</option>
                    <option value="account">Account</option>
                    <option value="url">URL</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Legislation</label>
                  <select
                    value={reportForm.legislation}
                    onChange={(e) => setReportForm((f) => ({ ...f, legislation: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                  >
                    {LEGISLATIONS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">State / UT</label>
                  <select
                    value={reportForm.state}
                    onChange={(e) => setReportForm((f) => ({ ...f, state: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                  >
                    {INDIA_STATES_GEO.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Account / Post / URL</label>
                  <input
                    type="text"
                    required
                    placeholder="@handle or URL"
                    value={reportForm.title}
                    onChange={(e) => setReportForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Reported Date</label>
                  <input
                    type="date"
                    required
                    value={reportForm.reportedDate}
                    onChange={(e) => setReportForm((f) => ({ ...f, reportedDate: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Source / Reference</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., MeitY Order (No. 150/2026)"
                  value={reportForm.sourceLabel}
                  onChange={(e) => setReportForm((f) => ({ ...f, sourceLabel: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Provide details of the content block..."
                  value={reportForm.description}
                  onChange={(e) => setReportForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded border border-[#B1B0A7] bg-[#E1E0D8]"
                />
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={reportForm.isJournalistOrNewsMedia}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, isJournalistOrNewsMedia: e.target.checked }))
                  }
                  className="w-4 h-4 rounded border-[#8E8D84] accent-[#195CA5]"
                />
                <span className="text-xs font-semibold text-[#121417]">
                  Mark as affecting Journalists &amp; News Media (reporter, newsroom, or news portal)
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="px-4 py-2 rounded border border-[#9E9D94] bg-[#C4C3BA] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#C90000] hover:bg-[#A30000] text-white text-xs font-bold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Inspector Modal */}
      {inspectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedRecord(null);
          }}
        >
          <div className="w-full max-w-lg rounded-lg border border-[#9E9D94] bg-[#D0CFC6] text-[#121417] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#242424] text-white flex items-center justify-between">
              <h3 className="font-editorial text-base font-bold truncate pr-4">
                {inspectedRecord.sourceLabel}
              </h3>
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                aria-label="Close record details"
                className="p-1 rounded hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded border border-[#B1B0A7] bg-[#C8C7BE] text-xs">
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">Record ID</div>
                  <div className="font-mono-num font-semibold mt-0.5">{inspectedRecord.id}</div>
                </div>
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">Reported Date</div>
                  <div className="font-mono-num font-semibold mt-0.5">
                    {formatDateEditorial(inspectedRecord.reportedDate)}
                  </div>
                </div>
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">Platform</div>
                  <div className="font-semibold mt-0.5 flex items-center gap-1.5">
                    <PlatformIcon platform={inspectedRecord.platform} size={14} />
                    {inspectedRecord.platform}
                  </div>
                </div>
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">State / UT</div>
                  <div className="font-semibold mt-0.5">{inspectedRecord.state || 'Unspecified'}</div>
                </div>
              </div>

              <div>
                <div className="uppercase font-bold text-[#454A50] text-[10.5px]">
                  Account / Post / URL
                </div>
                <div className="font-mono-num text-xs mt-1 p-2 rounded bg-[#DFDED6] border border-[#B1B0A7] break-all">
                  {inspectedRecord.title}
                </div>
              </div>

              <div>
                <div className="uppercase font-bold text-[#454A50] text-[10.5px]">Description</div>
                <p className="mt-1 text-xs sm:text-sm text-[#121417] leading-relaxed">
                  {inspectedRecord.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {inspectedRecord.legislation.map((l) => (
                  <span
                    key={l}
                    className="px-2 py-0.5 rounded bg-[#195CA5] text-white text-xs font-semibold"
                  >
                    {l}
                  </span>
                ))}
                <span className="px-2 py-0.5 rounded bg-[#B8B7AE] text-[#121417] text-xs font-mono-num uppercase font-semibold">
                  {inspectedRecord.contentType}
                </span>
                {inspectedRecord.isJournalistOrNewsMedia && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DCE8F6] border border-[#AFC8E4] text-[#195CA5] text-xs font-bold">
                    <Newspaper size={12} />
                    Journalists &amp; News Media
                  </span>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#B1B0A7]">
                <button
                  type="button"
                  onClick={() => {
                    const cite = `SFLC.IN Free Speech Tracker — ${inspectedRecord.id} (${inspectedRecord.reportedDate}), ${inspectedRecord.platform}: ${inspectedRecord.sourceLabel}`;
                    navigator.clipboard?.writeText(cite);
                    showToast('Citation copied to clipboard');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#9E9D94] bg-[#C4C3BA] text-xs font-semibold"
                >
                  <Copy size={13} />
                  Copy citation
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedRecord(null)}
                  className="px-4 py-1.5 rounded bg-[#195CA5] text-white text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trending Issue Modal */}
      {inspectedIssue && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedIssue(null);
          }}
        >
          <div className="w-full max-w-lg rounded-lg border border-[#9E9D94] bg-[#D0CFC6] text-[#121417] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#242424] text-white flex items-center justify-between">
              <h3 className="font-editorial text-base font-bold pr-4">{inspectedIssue.title}</h3>
              <button
                type="button"
                onClick={() => setInspectedIssue(null)}
                aria-label="Close issue modal"
                className="p-1 rounded hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded border border-[#B1B0A7] bg-[#C8C7BE] text-xs">
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">Month</div>
                  <div className="font-semibold mt-0.5">{inspectedIssue.monthLabel}</div>
                </div>
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">
                    Documented Records
                  </div>
                  <div className="font-mono-num font-bold text-[#195CA5] mt-0.5">
                    {fmtNum(inspectedIssue.count)}
                  </div>
                </div>
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">Legislation</div>
                  <div className="font-semibold mt-0.5">{inspectedIssue.legislations.join(', ')}</div>
                </div>
                <div>
                  <div className="uppercase font-bold text-[#454A50] text-[10px]">Platforms</div>
                  <div className="font-semibold mt-0.5">{inspectedIssue.platforms.join(', ')}</div>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#454A50] leading-relaxed">
                {inspectedIssue.description}
              </p>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#B1B0A7]">
                <button
                  type="button"
                  onClick={() => setInspectedIssue(null)}
                  className="px-3.5 py-1.5 rounded border border-[#9E9D94] bg-[#C4C3BA] text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const law = inspectedIssue.legislations[0] || 'All Legislation';
                    setTableFilters((f) => ({ ...f, legislation: law }));
                    setInspectedIssue(null);
                    setPage(1);
                    recordsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                    showToast(`Filtered table for ${law}`);
                  }}
                  className="px-4 py-1.5 rounded bg-[#195CA5] text-white text-xs font-semibold"
                >
                  View matching records
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Info Modal */}
      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoModal(null);
          }}
        >
          <div className="w-full max-w-md rounded-lg border border-[#9E9D94] bg-[#D0CFC6] text-[#121417] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#242424] text-white flex items-center justify-between">
              <h3 className="font-editorial text-base font-bold">{infoModal.title}</h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close info modal"
                className="p-1 rounded hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 text-sm text-[#454A50] leading-relaxed">{infoModal.body}</div>
            <div className="px-5 py-3 border-t border-[#B1B0A7] flex justify-end">
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-4 py-1.5 rounded bg-[#195CA5] text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#121417] text-[#F2F1EC] border border-[#3A3D42] px-4 py-2.5 rounded text-xs font-medium shadow-lg flex items-center gap-2"
        >
          <Check size={14} className="text-[#7EB4E2]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
