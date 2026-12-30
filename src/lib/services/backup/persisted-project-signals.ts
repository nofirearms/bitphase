export interface PersistedProjectSignals {
	songs: unknown;
	patterns: unknown;
	patternOrder: unknown;
	patternColors: unknown;
	loopPointId: number;
	settings: unknown;
	tables: unknown;
	instruments: unknown;
}

export function readPersistedProjectSignals(project: PersistedProjectSignals): number {
	void project.songs;
	void project.patterns;
	void project.patternOrder;
	void project.patternColors;
	void project.settings;
	void project.tables;
	void project.instruments;
	return project.loopPointId;
}
