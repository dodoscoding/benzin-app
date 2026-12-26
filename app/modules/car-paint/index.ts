import { requireOptionalNativeModule } from 'expo';

/** `png` is only there when it was painted. `lowest` is the lowest solid pixel of every column. */
type Painted = { png?: string | null; lowest: number[]; width: number; height: number };

/** Paints a photo outside the JS thread. Undefined where the app was built without it. */
export const carPaint = requireOptionalNativeModule<{
  paint(png: string, colour: string | null): Promise<Painted>;
}>('CarPaint');
