export const LOCATION_DATA = {
  'United States': {
    states: {
      California: ['San Francisco', 'Los Angeles', 'San Diego', 'San Jose', 'Sacramento'],
      'New York': ['New York City', 'Buffalo', 'Albany', 'Rochester', 'Syracuse'],
      Texas: ['Austin', 'Houston', 'Dallas', 'San Antonio', 'Fort Worth'],
      Washington: ['Seattle', 'Spokane', 'Tacoma', 'Bellevue', 'Olympia'],
      Illinois: ['Chicago', 'Springfield', 'Naperville', 'Rockford', 'Peoria'],
      Massachusetts: ['Boston', 'Worcester', 'Springfield', 'Cambridge', 'Lowell'],
    },
  },
  'United Kingdom': {
    states: {
      England: ['London', 'Manchester', 'Birmingham', 'Liverpool', 'Leeds'],
      Scotland: ['Edinburgh', 'Glasgow', 'Aberdeen', 'Dundee', 'Inverness'],
      Wales: ['Cardiff', 'Swansea', 'Newport', 'Bangor', 'St Davids'],
      'Northern Ireland': ['Belfast', 'Derry', 'Lisburn', 'Newry', 'Armagh'],
    },
  },
  Germany: {
    states: {
      Bavaria: ['Munich', 'Nuremberg', 'Augsburg', 'Regensburg', 'Würzburg'],
      Berlin: ['Berlin'],
      'Baden-Württemberg': ['Stuttgart', 'Freiburg', 'Heidelberg', 'Karlsruhe', 'Ulm'],
      'North Rhine-Westphalia': ['Cologne', 'Düsseldorf', 'Dortmund', 'Essen', 'Duisburg'],
    },
  },
  Canada: {
    states: {
      Ontario: ['Toronto', 'Ottawa', 'Hamilton', 'London', 'Kingston'],
      'British Columbia': ['Vancouver', 'Victoria', 'Burnaby', 'Surrey', 'Kelowna'],
      Quebec: ['Montreal', 'Quebec City', 'Laval', 'Gatineau', 'Longueuil'],
      Alberta: ['Calgary', 'Edmonton', 'Red Deer', 'Lethbridge', 'Fort McMurray'],
    },
  },
  India: {
    states: {
      Karnataka: ['Bangalore', 'Mysore', 'Mangalore', 'Hubli', 'Belgaum'],
      Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Aurangabad'],
      'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
      Delhi: ['New Delhi', 'Delhi'],
    },
  },
  Australia: {
    states: {
      'New South Wales': ['Sydney', 'Newcastle', 'Wollongong', 'Coffs Harbour', 'Albury'],
      Victoria: ['Melbourne', 'Geelong', 'Ballarat', 'Bendigo', 'Mildura'],
      Queensland: ['Brisbane', 'Gold Coast', 'Cairns', 'Townsville', 'Toowoomba'],
      'Western Australia': ['Perth', 'Fremantle', 'Bunbury', 'Geraldton', 'Albany'],
    },
  },
};

export const COUNTRIES = Object.keys(LOCATION_DATA);

export const getStates = (country) => {
  const entry = LOCATION_DATA[country];
  return entry ? Object.keys(entry.states) : [];
};

export const getCities = (country, state) => {
  const entry = LOCATION_DATA[country];
  return entry && entry.states[state] ? entry.states[state] : [];
};

export const formatLocation = (country, state, city) => {
  const parts = [city, state, country].filter(Boolean);
  return parts.join(', ');
};
