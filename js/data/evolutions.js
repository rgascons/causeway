// Evolutions: a power at rank 5, plus its partner at any rank, can turn into something new.

// What they do is in evolutions.js.
export const EVO_RANK = 5;

export const EVO = {
  stars: { with: 'chain', n: 'Storm bells', t: 'Every bell that lands sends lightning out to everything around it.' },
  blades: { with: 'smoke', n: 'Reaper\'s wheel', t: 'Your scythes grow huge, and monsters are dragged into your smoke.' },
  bolt: { with: 'wake', n: 'Comets', t: 'Your bolts leave burning ground everywhere they fly.' },
  frost: { with: 'bolt', n: 'Glass winter', t: 'Your pulse freezes monsters solid. Slowed ones shatter into ice shards when they die.' }
};
