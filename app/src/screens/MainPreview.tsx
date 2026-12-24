import { useState } from 'react';
import { memorySource } from '../fuel/historySource';
import { sampleHistory, type Sample } from '../fuel/sampleHistory';
import { CarScreens } from './CarScreens';

export function MainPreview({ sample, onExit }: { sample: Sample; onExit: () => void }) {
  const [source] = useState(() => memorySource(sampleHistory(sample)));
  return <CarScreens source={source} onExit={onExit} />;
}
