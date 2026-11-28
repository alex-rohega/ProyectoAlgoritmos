export interface Vec2 {
  x: number;
  y: number;
}

export type Direction = 'down' | 'up' | 'left' | 'right';

export interface PortalInfo {
  id: 'color' | 'traveler';
  route: '/color' | '/traveler';
  title: string;
  subtitle: string;
  accentColor: string;
  secondaryColor: string;
  x: number;
  y: number;
  status: string;
}

export interface LobbyConfig {
  world: {
    width: number;
    height: number;
  };
  spawn: Vec2;
  character: {
    name: string;
    description: string;
  };
  portals: PortalInfo[];
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export interface PortalStatusResponse {
  portal: string;
  title: string;
  ready: boolean;
  message: string;
}
