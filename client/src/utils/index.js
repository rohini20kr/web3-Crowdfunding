export const daysLeft = (deadline) => {
  const d = Number(deadline);
  if (Number.isNaN(d)) return '0';

  // If caller passed seconds (common from Solidity) convert to ms.
  // Seconds timestamps are ~10 digits (< 1e12). Milliseconds are ~13 digits.
  const ts = d < 1e12 ? d * 1000 : d;

  const difference = ts - Date.now();
  // Use ceil so a fraction of a day counts as 1 day left (better UX)
  const remainingDays = Math.ceil(difference / (1000 * 3600 * 24));

  return remainingDays.toString();
};

export const calculateBarPercentage = (goal, raisedAmount) => {
  const percentage = Math.round((raisedAmount * 100) / goal);

  return percentage;
};

export const checkIfImage = (url, callback) => {
  const img = new Image();
  img.src = url;

  if (img.complete) callback(true);

  img.onload = () => callback(true);
  img.onerror = () => callback(false);
};
