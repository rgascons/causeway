/** The recipe panel: which powers evolve, what each needs, and how far the player is. */
import type { EvolutionId, PowerId } from '../types/index.ts';
import { BELLRINGER } from '../data/boss.ts';
import { EVOLUTION_RANK, EVOLUTIONS } from '../data/evolutions.ts';
import { POWERS } from '../data/powers.ts';
import { areEvolutionsUnlocked, hasEvolved } from '../game/evolutions.ts';
import { evolutionsOfAct } from '../game/power-pool.ts';
import { state } from '../game/state.ts';
import { joinHtml } from './html.ts';

/** How far a power is from the rank a recipe needs. */
function progressCaption(rank: number, neededRank: number) {
  if (neededRank > 1) {
    return rank < neededRank ? `Rank ${rank} of ${neededRank}` : `Rank ${rank}`;
  }
  return rank > 0 ? 'Owned' : 'Any rank';
}

function ingredientHtml(id: PowerId, neededRank: number) {
  const rank = state.powers[id] ?? 0;
  return `
    <div class="ingredient ${rank >= neededRank ? 'is-ready' : ''}">
      ${POWERS[id].icon}
      <div><strong>${POWERS[id].name}</strong><span>${progressCaption(rank, neededRank)}</span></div>
    </div>`;
}

function recipeHtml(id: EvolutionId) {
  const { name, description, partner } = EVOLUTIONS[id];
  return `
    <li class="recipe ${hasEvolved(id) ? 'is-evolved' : ''}">
      ${ingredientHtml(id, EVOLUTION_RANK)}
      <b class="sign">+</b>
      ${ingredientHtml(partner, 1)}
      <b class="sign">=</b>
      <div class="result">
        <strong>${name}${hasEvolved(id) ? ' (evolved)' : ''}</strong>
        <span>${description}</span>
      </div>
    </li>`;
}

/** All recipes, or what to do to learn them. */
export function recipePanelHtml() {
  if (!areEvolutionsUnlocked()) {
    return `<h3>Recipes</h3><p>Defeat ${BELLRINGER.nameInText} to learn how powers evolve.</p>`;
  }
  return `<h3>Recipes</h3><ul class="recipes">${joinHtml(evolutionsOfAct(state.act), recipeHtml)}</ul>`;
}
