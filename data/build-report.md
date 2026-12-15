# Data build report

Generated 2026-12-15T16:14:25.552Z by `npm run build-data`. Source: nflverse-data releases.

## Loaded
- Season rosters: 1920–2026 (107 files, 142,787 rows)
- Weekly rosters: 2002–2026 (25 files, 940,373 rows)
- players.csv: 26,513 rows, 25,033 matched to roster players
- draft_picks.csv: 12,927 rows, 9,479 matched to roster players

## Output
- `public/data/nfl.json`: 4.44 MB
- 32,953 players, 119 teams, 1032 colleges, 100 jersey numbers

## Coverage by debut decade
Share of players with at least one known college / jersey number. Gaps are in the source data; nothing is filled in by hand.

| Decade | Players | College | Number |
|---|---:|---:|---:|
| 1920s | 1,828 | 0% | 0% |
| 1930s | 1,128 | 0% | 0% |
| 1940s | 1,749 | 0% | 1% |
| 1950s | 1,151 | 0% | 0% |
| 1960s | 2,455 | 17% | 1% |
| 1970s | 2,692 | 87% | 3% |
| 1980s | 4,083 | 100% | 12% |
| 1990s | 3,564 | 100% | 75% |
| 2000s | 3,968 | 100% | 100% |
| 2010s | 5,878 | 97% | 99% |
| 2020s | 4,457 | 93% | 98% |

## Known gaps
- Jersey number `0` before 2023 is a placeholder for "unknown" in nflverse, so it is ignored (63,297 rows). Real pre-2023 wearers of 0 or 00 (e.g. Jim Otto) are lost.
- Before 2002 only season rosters exist, which list most players under one team per season, so some mid-season trades are missing.
- Rows with no id, headshot or birth date (each treated as its own player): 113.

## Identity merges refused (4)
Players who share a headshot URL with someone born on a clearly different date. They were kept as separate players.

- Elijah Hicks, born 1999-10-16, shares a headshot with a player born 1997-09-16
- Quartney Davis, born 1998-04-07, shares a headshot with a player born 1997-08-28
- Richie Grant, born 1997-11-09, shares a headshot with a player born 1995-08-28
- Tom Mack, born 1943-11-01, shares a headshot with a player born 1934-07-26


## Colleges to review (59)
Names that look alike but were not merged. If two are the same school, add the spelling to `CANONICAL` in `scripts/lib/colleges.ts`.

- Alabama | Alabama State
- Albany | Albany State (GA)
- Arizona | Arizona State
- Arkansas | Arkansas State
- Augustana (SD) | Augustana College (IL)
- Boston College | Boston University
- California | California (PA)
- Carroll (MT) | Carroll College
- Charleston | Charleston (WV)
- Chattanooga | Chattanooga State
- Colorado | Colorado College | Colorado State | Colorado State (Pueblo)
- Concordia (MN) | Concordia (QB) | Concordia College | Concordia University | Concordia University (WI)
- Delaware | Delaware State
- Florida | Florida State
- Georgetown | Georgetown (KY)
- Georgia | Georgia State
- Holy Cross | Holy Cross College
- Idaho | Idaho State
- Illinois | Illinois College | Illinois State
- Indiana | Indiana (PA) | Indiana State
- Iowa | Iowa State | Iowa, Central University of
- Jacksonville | Jacksonville State
- Kansas | Kansas State
- Kentucky | Kentucky State
- Louisiana | Louisiana College
- LSU | LSU (Shreveport)
- Maryland | Maryland University (Eastern Shore)
- Miami (FL) | Miami (OH)
- Michigan | Michigan State
- Minnesota | Minnesota State
- Mississippi College | Mississippi State
- Missouri | Missouri State
- Monmouth | Monmouth (IL) | Monmouth (NJ) | Monmouth College
- Montana | Montana State
- New Mexico | New Mexico State
- North Dakota | North Dakota State
- Northeastern | Northeastern State (OK)
- Northwestern | Northwestern (IA) | Northwestern College (MN) | Northwestern State (LA)
- Notre Dame | Notre Dame College (OH)
- Ohio | Ohio State
- Oklahoma | Oklahoma State
- Oregon | Oregon State
- Pacific | Pacific University (OR)
- Penn | Penn State
- Portland | Portland State
- San Diego | San Diego State
- South Carolina | South Carolina State
- South Dakota | South Dakota State
- St. John's (MN) | St. John's University
- St. Mary's College (CA) | St. Marys University (Canada)
- Tennessee | Tennessee State
- Texas | Texas State
- Union College | Union College (KY)
- Utah | Utah State
- Virginia | Virginia State
- Washington | Washington (MO) | Washington State
- Wayne State | Wayne State (MI) | Wayne State (NE)
- West Virginia | West Virginia State
- Westminster College (MO) | Westminster College (PA)
