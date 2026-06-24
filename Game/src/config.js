// Shared constants for the city + simulation.

export const WORLD = 1400;        // ground plane size

// City grid
export const BLOCK = 58;          // distance between road centerlines
export const ROAD_W = 14;         // road width
export const GN = 14;             // blocks per axis (=> GN+1 roads each way)
export const HALF = (GN / 2) * BLOCK;          // half extent of the road network
export const SPAN = GN * BLOCK + ROAD_W;       // full length of a road incl. caps

// Road centerline coordinates: -HALF .. +HALF
export const lines = [];
for (let k = 0; k <= GN; k++) lines.push((k - GN / 2) * BLOCK);

// Cardinal directions: N S E W (index pairs 0/1 and 2/3 are opposites)
export const DIRS = [ { x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }, { x: -1, z: 0 } ];

// Car physics
export const MAX_SPEED = 55;
export const MAX_REVERSE = -14;
export const ACCEL = 26;
export const BRAKE = 42;
export const ENGINE_DRAG = 6;
export const STEER_MAX = 0.62;
export const STEER_SPEED = 3.2;
