export const ACTIVITY_CIRCLE_PER_DAY = 5;
export const ACTIVITY_CROWN_PER_DAY = 15;

export const activityOrnaments = (averagePerDay) => {
  const average = Number(averagePerDay) || 0;
  return {
    hasCircleOrnament: average >= ACTIVITY_CIRCLE_PER_DAY,
    hasCrown: average >= ACTIVITY_CROWN_PER_DAY,
  };
};
