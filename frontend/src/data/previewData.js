// Frontend-only sample preview data for UI layout demonstration.
// No real authentication, encryption, or server persistence is represented here.

export const PREVIEW_USER = {
  fullName: 'Amina Tariq',
  email: 'amina.tariq@university.edu',
  role: 'Semester Project Member',
  workspaceId: 'SV-PREVIEW-01',
  joinedDate: 'Sep 2026',
  storageUsedLabel: '18.4 MB',
  storageQuotaLabel: '500 MB',
  storagePercent: 3.7,
};

export const PREVIEW_FILES = [
  {
    id: 'file-1',
    name: 'semester-project-proposal.pdf',
    category: 'Document',
    sizeBytes: 2450120,
    uploadedAt: '2026-12-01 14:22',
    storageStatus: 'Sample Preview',
    plannedCipher: 'AES-256-GCM (Planned)',
  },
  {
    id: 'file-2',
    name: 'architecture-diagram-v2.png',
    category: 'Image',
    sizeBytes: 1184320,
    uploadedAt: '2026-12-01 18:05',
    storageStatus: 'Sample Preview',
    plannedCipher: 'AES-256-GCM (Planned)',
  },
  {
    id: 'file-3',
    name: 'threat-model-matrix.xlsx',
    category: 'Spreadsheet',
    sizeBytes: 642800,
    uploadedAt: '2026-12-02 10:40',
    storageStatus: 'Sample Preview',
    plannedCipher: 'AES-256-GCM (Planned)',
  },
  {
    id: 'file-4',
    name: 'api-endpoint-specs.json',
    category: 'Configuration',
    sizeBytes: 94210,
    uploadedAt: '2026-12-03 09:15',
    storageStatus: 'Sample Preview',
    plannedCipher: 'AES-256-GCM (Planned)',
  },
];

export const PREVIEW_RECENT_ACTIVITY = [
  {
    id: 'act-1',
    action: 'Sample File Entry Viewed',
    target: 'semester-project-proposal.pdf',
    timestamp: 'Today, 09:15 AM',
    badge: 'Preview',
    tone: 'blue',
  },
  {
    id: 'act-2',
    action: 'Upload Dropzone Opened',
    target: 'Client-side staging UI',
    timestamp: 'Yesterday, 06:40 PM',
    badge: 'UI Event',
    tone: 'slate',
  },
  {
    id: 'act-3',
    action: 'API Health Verified',
    target: 'GET /api/health',
    timestamp: 'Live Endpoint Ready',
    badge: 'Active Route',
    tone: 'emerald',
  },
  {
    id: 'act-4',
    action: 'Auth Module Scheduled',
    target: 'Phase 2 Security Milestone',
    timestamp: 'Upcoming',
    badge: 'Planned',
    tone: 'amber',
  },
];

export const PREVIEW_SECURITY_LOGS = [
  {
    id: 'log-101',
    timestamp: '2026-12-03 20:14:08',
    category: 'System',
    event: 'API Health Endpoint Check',
    actor: 'System Monitor',
    source: 'localhost',
    severity: 'Info',
    tone: 'emerald',
    details: 'Sample audit row representing a standard /api/health diagnostic request.',
  },
  {
    id: 'log-102',
    timestamp: '2026-12-03 19:52:41',
    category: 'File Access',
    event: 'Vault Table Preview Loaded',
    actor: 'amina.tariq@university.edu (Preview)',
    source: 'Web UI',
    severity: 'Info',
    tone: 'blue',
    details: 'Displayed frontend sample file inventory; no backend decryption executed.',
  },
  {
    id: 'log-103',
    timestamp: '2026-12-02 22:18:05',
    category: 'Auth',
    event: 'Login Portal Visited (Auth Pending)',
    actor: 'Anonymous Visitor',
    source: 'Web UI',
    severity: 'Notice',
    tone: 'amber',
    details: 'Authentication endpoint is not active yet; form submission disabled for security.',
  },
  {
    id: 'log-104',
    timestamp: '2026-12-01 16:05:30',
    category: 'System',
    event: 'Private Storage Isolation Policy',
    actor: 'Server Config',
    source: 'backend/storage',
    severity: 'Policy',
    tone: 'blue',
    details: 'Configured private storage directory outside static web roots.',
  },
];
