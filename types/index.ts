export interface RepoRef {
  owner: string;
  repo: string;
}

export interface CommitSummary {
  sha: string;
  message: string;
  author: string;
  avatarUrl?: string;
  date: string; // ISO timestamp
}

export type FileChangeStatus =
  | "added"
  | "modified"
  | "removed"
  | "renamed"
  | "copied"
  | "changed"
  | "unchanged";

export interface FileCommit extends CommitSummary {
  status: FileChangeStatus;
}

export interface BuildingData {
  path: string;
  name: string;
  dir: string; // folder path, "" for repo root
  ext: string; // lowercase, without dot
  loc: number; // approximate lines of code
  commitCount: number;
  firstCommitDate: string;
  lastCommitDate: string;
  contributors: string[]; // most active first
  deleted: boolean;
  deletionCommit?: CommitSummary; // last commit before/at deletion
  commits: FileCommit[]; // chronological, within the analyzed window
}

export interface Contributor {
  login: string;
  avatarUrl?: string;
  commits: number;
}

export interface CityData {
  owner: string;
  repo: string;
  defaultBranch: string;
  stars: number;
  forks: number;
  description?: string;
  buildings: BuildingData[];
  contributors: Contributor[];
  totalCommitsAnalyzed: number;
  detailedCommits: number;
  minDate: string;
  maxDate: string;
  totalFiles: number;
  capped: boolean; // file cap applied
  truncatedHistory: boolean; // commit history window capped
}

// ---- layout ----

export interface PlacedBuilding {
  data: BuildingData;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  riseOrder: number; // chronological index for the load animation
  districtIndex: number;
}

export interface PlacedDistrict {
  path: string;
  x: number; // center
  z: number;
  width: number;
  depth: number;
  foundedDate: string;
}

export interface Road {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width?: number; // defaults to the standard street width
}

export interface CityLayout {
  buildings: PlacedBuilding[];
  districts: PlacedDistrict[];
  roads: Road[];
  plazaSize: number; // central Times Square plaza reserved at the origin
  radius: number; // rough city radius, used to frame the camera
}
