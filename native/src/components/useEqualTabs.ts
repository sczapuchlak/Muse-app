import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** Short tab bars share their width when every label fits at its existing type size. Long bars keep scrolling. */
export function useEqualTabs(tabs: readonly {id:string;label:string}[], chrome: number, gap: number, inset = 0) {
  const [width,setWidth] = useState(0);
  const [labels,setLabels] = useState<Record<string,number>>({});
  const key = (t:{id:string;label:string}) => `${t.id}:${t.label}`;
  const measured = tabs.every(t => labels[key(t)] > 0);
  const widest = Math.max(0,...tabs.map(t => labels[key(t)] ?? 0));
  const equal = tabs.length > 0 && tabs.length <= 3 && measured && (widest + chrome) * tabs.length + gap * (tabs.length - 1) <= width - inset;
  return {
    equal,
    onLayout: (e:LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width),
    labelLayout: (t:{id:string;label:string}) => (e:LayoutChangeEvent) => {
      const next=e.nativeEvent.layout.width,k=key(t);
      setLabels(previous => next > (previous[k] ?? 0) + .5 ? {...previous,[k]:next} : previous);
    },
  };
}
