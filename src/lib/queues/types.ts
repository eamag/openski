export type CameraSource =
	| {
			kind: 'panomax';
			panomaxId: number;
			resolution: string;
			tile: { width: number; height: number; rows: number; cols: number };
			composite: { width: number; height: number };
	  }
	| {
			kind: 'still';
			url: string;
			width: number;
			height: number;
			proxy: boolean;
			rotates: boolean;
	  };

export interface PanoramaDetail {
	box: [x0: number, y0: number, x1: number, y1: number];
	width: number;
	height: number;
	tile: [width: number, height: number];
	resolution: string;
	upscale?: number;
	blur?: number;
}

export interface Detection {
	x: number;
	y: number;
	w: number;
	h: number;
	score: number;
}
