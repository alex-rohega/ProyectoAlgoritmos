import {
  HealthResponse,
  LobbyConfig,
  PortalStatusResponse,
} from '../types/lobby';

export const DEFAULT_LOBBY_CONFIG: LobbyConfig = {
  world: {
    width: 1200,
    height: 700,
  },
  spawn: {
    x: 600,
    y: 470,
  },
  character: {
    name: 'Explorador',
    description: 'Personaje principal con lentes y camisa de manga larga',
  },
  portals: [
    {
      id: 'color',
      route: '/color',
      title: 'Coloración de Grafos',
      subtitle: 'Número Cromático y Coloración de Vértices',
      accentColor: '#f43f5e',
      secondaryColor: '#38bdf8',
      x: 290,
      y: 265,
      status: 'ready',
    },
    {
      id: 'traveler',
      route: '/traveler',
      title: 'El Viajero (TSP)',
      subtitle: 'Recorrido Más Corto y Optimización de Rutas',
      accentColor: '#f59e0b',
      secondaryColor: '#2dd4bf',
      x: 910,
      y: 265,
      status: 'coming_soon',
    },
  ],
};

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 2000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    return await fetchJsonWithTimeout<HealthResponse>('/api/health');
  } catch {
    return null;
  }
}

export async function fetchLobbyConfig(): Promise<{
  config: LobbyConfig;
  fromBackend: boolean;
}> {
  try {
    const config = await fetchJsonWithTimeout<LobbyConfig>('/api/lobby');
    return { config, fromBackend: true };
  } catch {
    return { config: DEFAULT_LOBBY_CONFIG, fromBackend: false };
  }
}

export async function fetchPortalStatus(
  portal: 'color' | 'traveler'
): Promise<PortalStatusResponse | null> {
  try {
    return await fetchJsonWithTimeout<PortalStatusResponse>(
      `/api/${portal}/status`
    );
  } catch {
    return null;
  }
}
