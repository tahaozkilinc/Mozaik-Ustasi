import { createAlbumScene } from '../scenes/album/AlbumScene';
import { createCitiesScene } from '../scenes/cities/CitiesScene';
import { createGameScene } from '../scenes/game/GameScene';
import { createHomeScene } from '../scenes/home/HomeScene';
import { createLeaderboardScene } from '../scenes/leaderboard/LeaderboardScene';
import { createSettingsScene } from '../scenes/settings/SettingsScene';
import { createShopScene } from '../scenes/shop/ShopScene';
import type { AppContext } from './context';
import type { Route, Scene } from './routes';

export function createScene(ctx: AppContext, route: Route): Scene {
  switch (route.name) {
    case 'home':
      return createHomeScene(ctx);
    case 'level':
      return createGameScene(ctx, { kind: 'level', number: route.number });
    case 'daily':
      return createGameScene(ctx, { kind: 'daily' });
    case 'cities':
      return createCitiesScene(ctx);
    case 'album':
      return createAlbumScene(ctx);
    case 'leaderboard':
      return createLeaderboardScene(ctx);
    case 'shop':
      return createShopScene(ctx);
    case 'settings':
      return createSettingsScene(ctx);
  }
}
