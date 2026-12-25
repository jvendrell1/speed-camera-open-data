/**
 * Coordinates in radars.txt whose decimal point was lost (an 8- or 9-digit number where the
 * UTM value has 6 or 7 digits before the comma). Each fix only restores the decimal point; it
 * is applied only while the published X and Y are exactly as below (if the SCT fixes its
 * file, the published value is used), and only where the restored point lies on the stated
 * road: checked against OpenStreetMap roads tagged with that reference. The published values
 * stay in `original`, and the record says it was corrected.
 *
 * Rows that cannot be fixed this way (both numbers on the same axis, or a restored point off
 * the road) stay rejected until checked against the official kilometre points (ICGC).
 */
export interface CoordinateFix {
  /** The record id as built by the adapter: road|PK|X|Y as published. */
  id: string;
  x: number;
  y: number;
  check: string;
}

export const SCT_COORDINATE_FIXES: readonly CoordinateFix[] = [
  { id: 'B-10|18,5|42552972|457695385', x: 425529.72, y: 4576953.85, check: '13 m from the B-10 (OpenStreetMap, 2026-12-25)' },
  { id: 'C-17|33,546|43952336|461854323', x: 439523.36, y: 4618543.23, check: '3 m from the C-17 (OpenStreetMap, 2026-12-25)' },
];
