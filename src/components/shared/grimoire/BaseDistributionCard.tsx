import { useState } from 'react';
import { cn } from '../../../utils/cn';
import GrimoireCard from '../ui/GrimoireCard';
import type { RoleDistribution } from '../../../constants';
import ToggleSwitch from '../ui/ToggleSwitch';

interface BaseDistributionCardProps {
  id?: string;
  playerCount: number;
  dist: RoleDistribution;
  currentDist?: RoleDistribution;
  isLightModeActive?: boolean;
}

export default function BaseDistributionCard({
  id = 'standard-base-distribution',
  playerCount,
  dist,
  currentDist,
  isLightModeActive = false,
}: BaseDistributionCardProps) {
  const [showCurrent, setShowCurrent] = useState(false);
  const displayedDist = showCurrent && currentDist ? currentDist : dist;

  return (
    <GrimoireCard
      id={id}
      isLightModeActive={isLightModeActive}
      className={cn('text-left', isLightModeActive && 'text-clocktower-night')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className={cn(
          'text-sm font-semibold',
          isLightModeActive ? 'text-gray-600' : 'text-gray-500'
        )}>{showCurrent && currentDist ? 'Current distribution' : 'Base distribution'}</h4>
        {currentDist && (
          <label
            htmlFor={`${id}-current-toggle`}
            className={cn(
              'flex cursor-pointer items-center gap-1.5 text-xs font-semibold',
              isLightModeActive ? 'text-gray-600' : 'text-gray-500'
            )}
          >
            Current
            <ToggleSwitch
              id={`${id}-current-toggle`}
              checked={showCurrent}
              onChange={setShowCurrent}
              isLightModeActive={isLightModeActive}
            />
          </label>
        )}
      </div>

      {playerCount >= 5 ? (
        <div className="grid text-center text-[10px] font-mono grid-cols-2 sm:grid-cols-4 md:grid-cols-2 xl:grid-cols-4 gap-x-1 gap-y-2.5">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-gray-500 font-sans">Townsfolk</div>
            <div className="font-bold text-lg leading-none mt-0.5 text-clocktower-townsfolk">{displayedDist.townsfolk}</div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-gray-500 font-sans">Outsiders</div>
            <div className="font-bold text-lg leading-none mt-0.5 text-clocktower-outsider">{displayedDist.outsider}</div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-gray-500 font-sans">Minions</div>
            <div className="font-bold text-lg leading-none mt-0.5 text-clocktower-minion">{displayedDist.minion}</div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-gray-500 font-sans">Demons</div>
            <div className="font-bold text-lg leading-none mt-0.5 text-clocktower-demon">{displayedDist.demon}</div>
          </div>
        </div>
      ) : (
        <p className={cn("text-xs italic pt-1", isLightModeActive ? "text-gray-500" : "text-gray-500")}>Add at least 5 players to view distribution.</p>
      )}
    </GrimoireCard>
  );
}
