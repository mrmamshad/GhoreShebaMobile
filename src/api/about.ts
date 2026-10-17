import { client } from './client';

export interface AboutContent {
  mission: string;
  vision: string;
}

/**
 * Fetch the current Mission / Vision paragraphs for the About Us screen.
 *
 * This endpoint is public (no auth token required) so the About Us screen
 * can show the latest content even before login. Values are pulled from
 * the settings table, which the web admin edits from the "About Us" panel.
 * The screen falls back to its built-in copy when either field is empty
 * or the request fails.
 */
export const aboutApi = {
  getMissionVision: async (): Promise<AboutContent> => {
    const res = await client.get<AboutContent>('/about/mission-vision');
    return {
      mission: res.data?.mission ?? '',
      vision: res.data?.vision ?? '',
    };
  },
};
