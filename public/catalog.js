// Curated starter titles. OMDb supplies current poster art, short plots, and ratings.
// Each group adds broad browse tags; the title page uses OMDb's specific genres when available.
function makeGroup(media, tags, rows) {
  return rows.trim().split("\n").filter(Boolean).map(line => {
    const [title, year] = line.split("|");
    const slug = `${media}-${title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${year}`;
    return { id: slug, title, year: Number(year) || null, kind: media, genres: tags };
  });
}

export const catalog = [
  makeGroup("series", ["Crime", "Drama"], `
The Wire|2002
The Sopranos|1999
Breaking Bad|2008
Better Call Saul|2015
Deadwood|2004
Succession|2018
The Shield|2002
The Corner|2000
Treme|2010
The Deuce|2017
Homicide: Life on the Street|1993
Mare of Easttown|2021
The Night Of|2016
Boardwalk Empire|2010
We Own This City|2022
Bosch|2014
Justified|2010
Southland|2009
The Killing|2011
Luther|2010
Top Boy|2011
Narcos|2015
Gomorrah|2014
ZeroZeroZero|2020
Line of Duty|2012
The Fall|2013
Broadchurch|2013
Happy Valley|2014
The Bridge|2011
The Killing (Danish)|2007
Banshee|2013
Fargo|2014
Oz|1997
The Knick|2014
The Americans|2013
Homeland|2011
The Good Wife|2009
The Good Fight|2017
The Night Manager|2016
The Honourable Woman|2014
The Looming Tower|2018
The Bureau|2015
Borgen|2010
Show Me a Hero|2015
Peaky Blinders|2013
The White Lotus|2021
True Detective|2014
True Detective: Night Country|2024
The Night Agent|2023
The Capture|2019
The Old Man|2022
Slow Horses|2022
The Gentlemen|2024
Mr Inbetween|2018
Patriot|2015
Quarry|2016
The Penguin|2024
The Long Shadow|2023
The Investigation|2020
Under the Banner of Heaven|2022
Unbelievable|2019
When They See Us|2019
The Staircase|2022
The Jinx|2015
The People v. O. J. Simpson: American Crime Story|2016
Prime Suspect|1991
Cracker|1993
Endeavour|2012
Shetland|2013
The Tunnel|2013
Giri/Haji|2019
Rectify|2013
Tokyo Vice|2022
The Long Road Home|2017
The Missing|2014
Unforgotten|2015
The Shadow Line|2011
`),
  makeGroup("series", ["Period", "History", "Drama"], `
Rome|2005
John Adams|2008
Shōgun|2024
Shogun|1980
Band of Brothers|2001
The Pacific|2010
Generation Kill|2008
The Crown|2016
Downton Abbey|2010
The Tudors|2007
Wolf Hall|2015
Wolf Hall: The Mirror and the Light|2024
The Last Kingdom|2015
Vikings|2013
Vikings: Valhalla|2022
The Terror|2018
The North Water|2021
Lonesome Dove|1989
I, Claudius|1976
The Jewel in the Crown|1984
Brideshead Revisited|1981
Upstairs, Downstairs|1971
The Winds of War|1983
War and Remembrance|1988
North and South|1985
Roots|1977
Holocaust|1978
The World at War|1973
The Vietnam War|2017
The Civil War|1990
The War|2007
The Roosevelts|2014
The West|1996
The Ascent of Man|1973
The Six Wives of Henry VIII|1970
Elizabeth R|1971
Poldark|2015
The Forsyte Saga|2002
The Gilded Age|2022
The Knick: Period Drama|2014
Taboo|2017
The Alienist|2018
Penny Dreadful|2014
Carnivàle|2003
Deadwood: The Movie|2019
Godless|2017
1883|2021
1923|2022
The English|2022
Billy the Kid|2022
The Good Lord Bird|2020
The Luminaries|2020
A Very English Scandal|2018
A Very British Scandal|2021
The Serpent|2021
The Borgias|2011
Medici|2016
The White Queen|2013
The White Princess|2017
The Spanish Princess|2019
The Great|2020
The Empress|2022
The New Look|2024
Lessons in Chemistry|2023
The Sympathizer|2024
The Singing Detective|1986
Foyle's War|2002
Our Friends in the North|1996
The Sandbaggers|1978
The Prisoner|1967
Hill Street Blues|1981
Columbo|1971
`),
  makeGroup("series", ["Science Fiction", "Fantasy", "Otherworldly"], `
The Leftovers|2014
Watchmen|2019
The Expanse|2015
Severance|2022
Andor|2022
Lost|2004
Twin Peaks|1990
Twin Peaks: The Return|2017
The X-Files|1993
Fringe|2008
Dark|2017
The OA|2016
Yellowjackets|2021
Station Eleven|2021
Battlestar Galactica|2004
Black Mirror|2011
The Twilight Zone|1959
Star Trek: Deep Space Nine|1993
The Sandman|2022
American Gods|2017
Les Revenants|2012
Russian Doll|2019
1899|2022
The Devil's Hour|2022
Dead Like Me|2003
Pushing Daisies|2007
The Haunting of Hill House|2018
Midnight Mass|2021
Maniac|2018
The Good Place|2016
The Handmaid's Tale|2017
Game of Thrones|2011
House of the Dragon|2022
The Last of Us|2023
Silo|2023
Foundation|2021
For All Mankind|2019
Devs|2020
Counterpart|2017
Tales from the Loop|2020
Firefly|2002
Babylon 5|1993
Farscape|1999
The Orville|2017
Doctor Who|1963
Doctor Who (2005)|2005
The Twilight Zone (1985)|1985
The Outer Limits|1995
The Returned|2015
The Terror: Infamy|2019
Carnival Row|2019
His Dark Materials|2019
Good Omens|2019
The Nevers|2021
The Peripheral|2022
Mrs. Davis|2023
Bodies|2023
The Lazarus Project|2022
The Curse|2023
The Resort|2022
The Third Day|2020
The Changeling|2023
The Kingdom|1994
The Kingdom (Riget)|1994
The Hitchhiker's Guide to the Galaxy|1981
Utopia (UK)|2013
Utopia (US)|2020
`),
  makeGroup("series", ["Drama", "Politics", "Law"], `
The West Wing|1999
The Newsroom|2012
The Thick of It|2005
Yes Minister|1980
Yes, Prime Minister|1986
A Very British Coup|1988
The Hour|2011
The Plot Against America|2020
The Looming Tower|2018
Years and Years|2019
The Regime|2024
The Diplomat|2023
The Newsreader|2021
The Honourable Woman|2014
The Politician's Wife|1995
The Amazing Mrs Pritchard|2006
The State Within|2006
The Trial of Christine Keeler|2019
The Night Of: Limited Series|2016
The People|2008
Perry Mason|2020
The Lincoln Lawyer|2022
The Practice|1997
L.A. Law|1986
The Paper Chase|1978
The Newsroom (UK)|2007
`),
  makeGroup("series", ["Comedy", "Drama"], `
Arrested Development|2003
Curb Your Enthusiasm|2000
Fleabag|2016
Atlanta|2016
30 Rock|2006
Veep|2012
The Office (US)|2005
The Office (UK)|2001
Parks and Recreation|2009
The Bear|2022
Reservation Dogs|2021
Barry|2018
Six Feet Under|2001
Friday Night Lights|2006
The Queen's Gambit|2020
Halt and Catch Fire|2014
M*A*S*H|1972
The Larry Sanders Show|1992
Frasier|1993
Cheers|1982
Freaks and Geeks|1999
The Wonder Years|1988
Community|2009
Schitt's Creek|2015
The Marvelous Mrs. Maisel|2017
Ramy|2019
Master of None|2015
Louie|2010
Better Things|2016
The Comeback|2005
Catastrophe|2015
Somebody Somewhere|2022
The Other Two|2019
The Rehearsal|2022
How To with John Wilson|2020
The Great|2020
This Fool|2022
The Righteous Gemstones|2019
Enlightened|2011
Girls|2012
Insecure|2016
The End of the F***ing World|2017
The Last Man on Earth|2015
Detectorists|2014
Ghosts (UK)|2019
The Vicar of Dibley|1994
The Royle Family|1998
The Young Ones|1982
Blackadder|1983
Yes, Minister: Comedy|1980
The Singing Detective|1986
The Chair|2021
Feel Good|2020
The Kominsky Method|2018
The Underground Railroad|2021
The Great North|2021
The Muppet Show|1976
`),
  makeGroup("series", ["Documentary", "History"], `
The Civil War|1990
The Vietnam War|2017
The War|2007
The World at War|1973
The Beatles: Get Back|2021
O.J.: Made in America|2016
The Last Dance|2020
The Jinx|2015
Making a Murderer|2015
The Staircase|2004
Wild Wild Country|2018
The Keepers|2017
The Vietnam War|2017
The Blue Planet|2001
Planet Earth|2006
Planet Earth II|2016
The Beatles Anthology|1995
The Last Movie Stars|2022
The Story of Film: An Odyssey|2011
The Roosevelts: An Intimate History|2014
`),
  makeGroup("movie", ["War", "History", "Drama"], `
Lawrence of Arabia|1962
The Bridge on the River Kwai|1957
Paths of Glory|1957
The Thin Red Line|1998
Saving Private Ryan|1998
Das Boot|1981
Come and See|1985
The Deer Hunter|1978
Apocalypse Now|1979
Platoon|1986
Full Metal Jacket|1987
Letters from Iwo Jima|2006
Flags of Our Fathers|2006
The Pianist|2002
Schindler's List|1993
The Zone of Interest|2023
The Battle of Algiers|1966
The Hurt Locker|2008
Black Hawk Down|2001
Master and Commander: The Far Side of the World|2003
The Longest Day|1962
The Great Escape|1963
The Guns of Navarone|1961
A Bridge Too Far|1977
Gallipoli|1981
The King|2019
The Last Duel|2021
The Northman|2022
The Last Emperor|1987
Braveheart|1995
Glory|1989
Gettysburg|1993
Lincoln|2012
JFK|1991
All the President's Men|1976
The Post|2017
Darkest Hour|2017
The Favourite|2018
The Death of Stalin|2017
The Assassination of Jesse James by the Coward Robert Ford|2007
Once Upon a Time in the West|1968
The Good, the Bad and the Ugly|1966
Unforgiven|1992
The Searchers|1956
The Wild Bunch|1969
The Revenant|2015
The Power of the Dog|2021
The Banshees of Inisherin|2022
The Irishman|2019
The Age of Innocence|1993
Barry Lyndon|1975
The Leopard|1963
Ran|1985
Seven Samurai|1954
The Favourite|2018
The Last of the Mohicans|1992
The Mission|1986
The Patriot|2000
The Crucible|1996
The Count of Monte Cristo|2002
The English Patient|1996
The Remains of the Day|1993
Atonement|2007
The Wonder|2022
The Dig|2021
The Outfit|2022
The Woman King|2022
`),
  makeGroup("movie", ["Drama", "Crime", "Politics"], `
The Godfather|1972
The Godfather Part II|1974
Goodfellas|1990
The Irishman|2019
Heat|1995
Chinatown|1974
The Conversation|1974
Serpico|1973
Dog Day Afternoon|1975
Network|1976
The Verdict|1982
12 Angry Men|1957
The Insider|1999
Michael Clayton|2007
Margin Call|2011
The Big Short|2015
Spotlight|2015
Zodiac|2007
Prisoners|2013
Mystic River|2003
No Country for Old Men|2007
There Will Be Blood|2007
The Master|2012
Boogie Nights|1997
Magnolia|1999
The Social Network|2010
Tár|2022
Anatomy of a Fall|2023
The Lives of Others|2006
Roma|2018
City of God|2002
The Battle of Algiers|1966
The French Connection|1971
The Long Goodbye|1973
The Third Man|1949
L.A. Confidential|1997
The Departed|2006
Eastern Promises|2007
A Prophet|2009
The Secret in Their Eyes|2009
The Hunt|2012
The Square|2017
Parasite|2019
Shoplifters|2018
The White Ribbon|2009
The Florida Project|2017
The Wrestler|2008
A Separation|2011
The Salesman|2016
The Farewell|2019
Minari|2020
Nomadland|2020
The Father|2020
Sound of Metal|2019
The Holdovers|2023
Past Lives|2023
The Zone of Interest|2023
The Great Beauty|2013
The Hunt for Red October|1990
The Report|2019
Official Secrets|2019
The Mauritanian|2021
The Trial of the Chicago 7|2020
The Constant Gardener|2005
A Most Wanted Man|2014
The Ghost Writer|2010
`),
  makeGroup("movie", ["Thriller", "Mystery", "Crime"], `
The Silence of the Lambs|1991
Se7en|1995
Memories of Murder|2003
The Chaser|2008
The Wailing|2016
The Secret in Their Eyes|2009
Memento|2000
The Prestige|2006
Gone Girl|2014
Fargo|1996
Blue Velvet|1986
Mulholland Drive|2001
Rear Window|1954
Vertigo|1958
North by Northwest|1959
The Maltese Falcon|1941
Double Indemnity|1944
The Big Sleep|1946
The Night of the Hunter|1955
The Third Man|1949
The French Connection|1971
Klute|1971
The Parallax View|1974
Blow Out|1981
The Vanishing|1988
The Usual Suspects|1995
L.A. Confidential|1997
The Talented Mr. Ripley|1999
The Bourne Identity|2002
The Lives of Others|2006
Tinker Tailor Soldier Spy|2011
Drive|2011
Nightcrawler|2014
Sicario|2015
Wind River|2017
The Guilty|2018
Uncut Gems|2019
The Outfit|2022
Decision to Leave|2022
The Killer|2023
Anatomy of a Fall|2023
The Batman|2022
The Conversation|1974
The Third Man|1949
The Long Goodbye|1973
The Parallax View|1974
The Day of the Jackal|1973
The Spy Who Came in from the Cold|1965
Three Days of the Condor|1975
The French Connection|1971
The Fugitive|1993
The Insider|1999
The Girl with the Dragon Tattoo|2011
The Handmaiden|2016
Burning|2018
The Guilty|2018
The Dry|2020
Decision to Leave|2022
The Outfit|2022
`),
  makeGroup("movie", ["Science Fiction", "Otherworldly", "Fantasy"], `
2001: A Space Odyssey|1968
Blade Runner|1982
Blade Runner 2049|2017
Arrival|2016
Ex Machina|2014
Children of Men|2006
Her|2013
Eternal Sunshine of the Spotless Mind|2004
The Truman Show|1998
Solaris|1972
Stalker|1979
The Matrix|1999
Akira|1988
Ghost in the Shell|1995
The Thing|1982
Alien|1979
Aliens|1986
Under the Skin|2013
Annihilation|2018
The Tree of Life|2011
Everything Everywhere All at Once|2022
Poor Things|2023
The Green Knight|2021
Pan's Labyrinth|2006
The Shape of Water|2017
Spirited Away|2001
Princess Mononoke|1997
My Neighbor Totoro|1988
The Tale of the Princess Kaguya|2013
Wings of Desire|1987
After Life|1998
The Seventh Seal|1957
The Fountain|2006
The Lobster|2015
The Killing of a Sacred Deer|2017
Being John Malkovich|1999
Adaptation|2002
Brazil|1985
The Fifth Element|1997
District 9|2009
Moon|2009
The Martian|2015
Interstellar|2014
The Terminator|1984
Terminator 2: Judgment Day|1991
The Iron Giant|1999
The Incredibles|2004
The Boy and the Heron|2023
The Fall|2006
The City of Lost Children|1995
Timecrimes|2007
Coherence|2013
Predestination|2014
The Vast of Night|2019
The Endless|2017
Contact|1997
Close Encounters of the Third Kind|1977
E.T. the Extra-Terrestrial|1982
The Abyss|1989
The NeverEnding Story|1984
The Princess Bride|1987
`),
  makeGroup("movie", ["Comedy", "Drama"], `
The Apartment|1960
Some Like It Hot|1959
Dr. Strangelove|1964
Annie Hall|1977
Broadcast News|1987
The Big Lebowski|1998
Rushmore|1998
The Royal Tenenbaums|2001
In Bruges|2008
The Grand Budapest Hotel|2014
The Favourite|2018
The Death of Stalin|2017
The Banshees of Inisherin|2022
Frances Ha|2012
Lady Bird|2017
The Worst Person in the World|2021
The Squid and the Whale|2005
Sideways|2004
Election|1999
Best in Show|2000
Waiting for Guffman|1996
This Is Spinal Tap|1984
The Player|1992
Being There|1979
Harold and Maude|1971
The Graduate|1967
Tootsie|1982
Groundhog Day|1993
Office Space|1999
Clueless|1995
The 40-Year-Old Virgin|2005
The Big Sick|2017
Palm Springs|2020
The Nice Guys|2016
The Death of Stalin|2017
The King of Comedy|1982
After Hours|1985
A Serious Man|2009
The Lobster|2015
The Meyerowitz Stories|2017
Dolemite Is My Name|2019
The Farewell|2019
The Holdovers|2023
American Fiction|2023
The Trip|2010
Local Hero|1983
The Full Monty|1997
Four Lions|2010
The Guard|2011
Hunt for the Wilderpeople|2016
The Straight Story|1999
The Station Agent|2003
The Intouchables|2011
Little Miss Sunshine|2006
Adaptation|2002
The Truman Show|1998
The Menu|2022
The Artist|2011
`),
  makeGroup("movie", ["Documentary", "History"], `
Hoop Dreams|1994
The Act of Killing|2012
The Look of Silence|2014
Man on Wire|2008
The Fog of War|2003
The Thin Blue Line|1988
Stories We Tell|2012
Grizzly Man|2005
The Last Waltz|1978
Stop Making Sense|1984
20 Feet from Stardom|2013
Searching for Sugar Man|2012
When We Were Kings|1996
The Gleaners and I|2000
The Square|2013
Collective|2019
For Sama|2019
Apollo 11|2019
They Shall Not Grow Old|2018
The War Room|1993
The Fog of War|2003
The Sorrow and the Pity|1969
Shoah|1985
The Battle of Chile|1975
The Last Emperor|1987
The Beatles: Get Back|2021
The Last Dance|2020
O.J.: Made in America|2016
The Vietnam War|2017
The Civil War|1990
The War|2007
The World at War|1973
The Rescue|2021
Free Solo|2018
Summer of Soul|2021
The Mole Agent|2020
The Eternal Memory|2023
The Territory|2022
The King of Kong|2007
Crumb|1994
American Movie|1999
Harlan County, USA|1976
The Times of Harvey Milk|1984
The Fog of War: Eleven Lessons|2003
The Queen of Versailles|2012
I Am Not Your Negro|2016
The Last Repair Shop|2023
`)
].flat();

// Remove repeated entries introduced by overlapping topical groups while preserving order.
const seen = new Set();
export const uniqueCatalog = catalog.filter(item => {
  const key = `${item.kind}|${item.title.toLowerCase()}|${item.year || ""}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});
