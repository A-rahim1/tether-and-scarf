export const LOADOUTS = {
  scout: { slot: 'support', cost: 1 },
  engineer: { slot: 'support', cost: 1 },
  gas: { slot: 'equipment', cost: 1 },
  blade: { slot: 'equipment', cost: 1 },
};

export function effectiveUpgrades(save) {
  return {
    gasLevel: save.upgrades.gasLevel + Number(save.loadout.equipment === 'gas'),
    bladeLevel: save.upgrades.bladeLevel + Number(save.loadout.equipment === 'blade'),
    hasScout: save.loadout.support === 'scout',
    hasEngineer: save.loadout.support === 'engineer',
  };
}
