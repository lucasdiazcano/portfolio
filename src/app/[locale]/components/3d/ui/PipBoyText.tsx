'use client';

import { Text as DreiText } from '@react-three/drei';
import type { ComponentProps } from 'react';

/** A local redistributable font covers the route's EN/ES text and terminal symbols.
 * Explicitly supplying it avoids Troika's network-only default font resolver.
 */
export default function PipBoyText(props: ComponentProps<typeof DreiText>) {
  return <DreiText {...props} font="/fonts/pipboy-dejavu-sans-mono.ttf" />;
}
