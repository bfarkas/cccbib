import type { UseEmblaCarouselType } from 'embla-carousel-react';

export type CarouselApi = NonNullable<UseEmblaCarouselType[1]>;
// Stands in for the duration and the speakers on the tile of a room or of a talk that is not released yet
export interface TileDetails { meta: string; note?: string; live?: boolean; idle?: boolean; progress?: number }
