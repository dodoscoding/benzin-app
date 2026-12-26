// The answers of the first setup, and which step follows.
import { carProblem, type BodyType } from '../db/rules';
import { red } from '../garage/garage';
import { typedCar, type CarFields } from '../screens/carFields';
import { rangeDisplay } from '../screens/main';
import { bodyGuess, enginesOf, typicalValues, type Engine } from './carFinder';

export type Step = 1 | 2 | 3 | 4 | 5;

type Fuel = { tank: string; average: string };
const noFuel: Fuel = { tank: '', average: '' };

export type Setup = {
  step: Step;
  /** "Aracımı bulamadım": the driver describes the car. */
  manual: boolean;
  model?: string;
  year?: number;
  /** 'none' where the fuel list has no engine for the model and year. */
  engine?: Engine | 'unknown' | 'none';
  /** The chosen model's fuel values, and apart from them those of a car that isn't found. */
  fuel: Fuel;
  own: Fuel;
  /** Unset while the model's name is used. */
  typedName?: string;
  /** Unset while it is guessed. */
  chosenBody?: BodyType;
  color: string;
  /** The driver took a photo of another time instead of the drawing. */
  older: boolean;
  level: number | null;
};

export const emptySetup: Setup = {
  step: 1,
  manual: false,
  fuel: noFuel,
  own: noFuel,
  color: red,
  older: false,
  level: null,
};

export type Action =
  | { type: 'model'; model: string }
  | { type: 'manual' }
  | { type: 'year'; year: number }
  | { type: 'engine'; engine: Engine | 'unknown' }
  | { type: 'colour'; color: string }
  | { type: 'body'; bodyType: BodyType }
  | { type: 'older'; use: boolean }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'name' | 'tank' | 'average'; text: string }
  | { type: 'level'; level: number | null };

const comma = (n: number) => String(n).replace('.', ',');

/** Some rows share a label but not the tank size or the consumption. */
const sameEngine = (a: Setup['engine'], b: Setup['engine']) =>
  typeof a === 'object' && typeof b === 'object'
    ? a.label === b.label && a.tank === b.tank && a.average === b.average
    : a === b;

function withEngine(state: Setup, engine: Engine | 'unknown'): Setup {
  // The same answer again keeps what the driver corrected.
  if (sameEngine(state.engine, engine)) return { ...state, step: 4 };
  const values =
    engine === 'unknown' ? typicalValues(enginesOf(state.model!, state.year!)) : engine;
  const fuel = values ? { tank: comma(values.tank), average: comma(values.average) } : noFuel;
  return { ...state, step: 4, engine, fuel };
}

function back(state: Setup): Step {
  if (state.step === 5) return state.manual ? 1 : 4;
  if (state.step === 4) return state.engine === 'none' ? 2 : 3;
  return state.step === 3 ? 2 : 1;
}

export function setupReducer(state: Setup, action: Action): Setup {
  switch (action.type) {
    case 'model': {
      const step: Step = 2;
      if (action.model === state.model) return { ...state, step, manual: false };
      return {
        ...state,
        step,
        manual: false,
        model: action.model,
        year: undefined,
        engine: undefined,
        fuel: noFuel,
        older: false,
        typedName: state.typedName?.trim() ? state.typedName : undefined,
        chosenBody: undefined,
      };
    }
    case 'manual':
      return { ...state, step: 5, manual: true };
    case 'year': {
      if (action.year === state.year) return { ...state, step: state.engine === 'none' ? 4 : 3 };
      const listed = enginesOf(state.model!, action.year).length > 0;
      return {
        ...state,
        step: listed ? 3 : 4,
        year: action.year,
        engine: listed ? undefined : 'none',
        fuel: noFuel,
        older: false,
      };
    }
    case 'engine':
      return withEngine(state, action.engine);
    case 'colour':
      return { ...state, color: action.color };
    case 'body':
      return { ...state, chosenBody: action.bodyType };
    case 'older':
      return { ...state, older: action.use };
    case 'next':
      return { ...state, step: 5 };
    case 'back':
      return { ...state, step: back(state) };
    case 'name':
      return { ...state, typedName: action.text };
    case 'tank':
    case 'average': {
      const key = state.manual ? 'own' : 'fuel';
      return { ...state, [key]: { ...state[key], [action.type]: action.text } };
    }
    case 'level':
      return { ...state, level: action.level };
  }
}

/** Whether the action changes a choice of the driver, which is what a haptic tick stands for. */
export function changesChoice(state: Setup, action: Action): boolean {
  switch (action.type) {
    case 'model':
      return action.model !== state.model;
    case 'year':
      return action.year !== state.year;
    case 'engine':
      return !sameEngine(state.engine, action.engine);
    case 'colour':
      return action.color.toLowerCase() !== state.color.toLowerCase();
    case 'body':
      return action.bodyType !== answers(state).bodyType;
    case 'older':
      return action.use !== state.older;
    // Moving on and typing are silent, and the level gauge ticks by itself.
    default:
      return false;
  }
}

/** What would be saved, as typed. */
export function answers(state: Setup): CarFields {
  const { manual, model = '', engine } = state;
  const row = typeof engine === 'object' ? engine : undefined;
  const guess = manual ? 'sedan' : bodyGuess(model, row?.body, row?.label);
  return {
    name: state.typedName ?? (manual ? '' : model),
    bodyType: state.chosenBody ?? guess,
    ...(manual ? state.own : state.fuel),
  };
}

export const readyToSave = (state: Setup) => carProblem(typedCar(answers(state)), []) === null;

/** The range at the chosen level, or null while it can't be told. */
export function rangeKm(state: Setup): number | null {
  const { tankLitres, averageConsumption } = typedCar(answers(state));
  if (state.level === null || !(tankLitres > 0) || !(averageConsumption > 0)) return null;
  return rangeDisplay((state.level * tankLitres * 100) / averageConsumption).km;
}
