/**
 * What a new site says where the sample pages speak as one hotel, by page (`home`, a slug, or `site`
 * for the header and footer) and block. Everything else of a sample page is seeded as it is.
 */
export const NEW_SITE: Readonly<
  Record<string, Readonly<Record<string, Readonly<Record<string, unknown>>>>>
> = {
  site: {
    navigation: { brandText: 'Your name' },
    footer: {
      brandText: 'Name of the hotel',
      address: 'Street, postcode and town',
      email: 'email@hotel.example',
    },
  },
  home: {
    opening: {
      heading: 'Name of the hotel',
      text: 'One sentence about the place, for example where the house is and how many rooms it has.',
    },
    'food-teaser': {
      heading: 'Dinner',
      text: 'One sentence about the food and where it comes from.',
    },
  },
  herbergi: {
    'page-intro': { text: 'One sentence about the rooms, for example how many they are.' },
  },
  'litid-herbergi': { room: { text: 'One or two sentences about the room and the view from it.' } },
  'stort-herbergi': { room: { text: 'One or two sentences about the room and the view from it.' } },
  svita: { room: { text: 'One or two sentences about the room and the view from it.' } },
  matur: {
    opening: { text: 'One sentence about the food and who is welcome.' },
    menu: {
      items: [
        { course: 'Starters', name: 'The first starter', text: 'what is in it' },
        { course: 'Starters', name: 'The second starter', text: 'what is in it' },
        { course: 'Main courses', name: 'The first main course', text: 'what is in it' },
        { course: 'Main courses', name: 'The second main course', text: 'what is in it' },
        { course: 'Desserts', name: 'The first dessert', text: 'what is in it' },
      ],
    },
    'picture-panel': { text: 'One sentence about breakfast.' },
  },
  nagrennid: {
    'page-intro': { text: 'Places we recommend to our guests.' },
    places: {
      items: ['The first place', 'The second place', 'The third place', 'The fourth place'].map(
        (name) => ({ name, distance: 'how far', text: 'One sentence about the place.' })
      ),
    },
  },
  'hafa-samband': {
    opening: { text: 'Street, postcode and town. When reception is open.' },
    'find-us': {
      email: 'email@hotel.example',
      mapHref: undefined,
      routes: ['By car', 'By air', 'By bus'].map((name) => ({
        name,
        time: 'how long',
        text: 'One sentence about the way.',
      })),
    },
  },
  personuvernd: {
    'page-intro': { text: 'Read this through and make it yours before the site goes live.' },
  },
};

/** The same words in Icelandic. `test/newSite.spec.ts` fails on a seeded text that is not here. */
export const ICELANDIC: Readonly<Record<string, string>> = {
  'Your name': 'Nafnið þitt',
  'Name of the hotel': 'Nafn hótelsins',
  'Street, postcode and town': 'Heimilisfang, póstnúmer og staður',
  Rooms: 'Herbergin',
  Food: 'Matur',
  Nearby: 'Nágrennið',
  Contact: 'Hafa samband',
  Privacy: 'Persónuvernd',
  'How to find us': 'Að rata til okkar',
  'Ask about free nights': 'Spyrja um lausar nætur',
  'When would you like to come?': 'Hvenær viltu koma?',
  'Send us your dates and we will answer by email.':
    'Sendu okkur dagana og við svörum í tölvupósti.',

  'One sentence about the place, for example where the house is and how many rooms it has.':
    'Ein setning um staðinn, til dæmis hvar húsið stendur og hvað herbergin eru mörg.',
  'See all rooms': 'Skoða öll herbergin',
  Dinner: 'Kvöldmatur',
  'One sentence about the food and where it comes from.':
    'Ein setning um matinn og hvaðan hann kemur.',
  'See the menu': 'Skoða matseðilinn',
  'Check-in': 'Innritun',
  '15:00 - 22:00': '15:00 - 22:00',
  'Check-out': 'Brottför',
  'by 11:00': 'til 11:00',
  'Breakfast, included': 'Morgunmatur, innifalinn',
  '7:30 - 10:00': '7:30 - 10:00',
  'Hot tub': 'Heiti potturinn',
  '7:00 - 23:00': '7:00 - 23:00',

  'One sentence about the rooms, for example how many they are.':
    'Ein setning um herbergin, til dæmis hvað þau eru mörg.',
  'In every room': 'Í öllum herbergjum',
  'Private bathroom with shower': 'Sérbaðherbergi með sturtu',
  'Duvets and wool blankets': 'Sængur og ullarteppi',
  'Coffee and tea': 'Kaffi og te',
  'Hairdryer and towels': 'Hárþurrka og handklæði',
  'Wi-Fi': 'Þráðlaust net',
  'Use of the hot tub': 'Aðgangur að heita pottinum',

  'Small room': 'Lítið herbergi',
  'Large room': 'Stórt herbergi',
  Suite: 'Svíta',
  'One or two sentences about the room and the view from it.':
    'Ein eða tvær setningar um herbergið og útsýnið úr því.',
  'Sleeps 1': 'Fyrir 1',
  'Sleeps 2': 'Fyrir 2',
  'Sleeps 4': 'Fyrir 4',
  '12 m²': '12 m²',
  '26 m²': '26 m²',
  '42 m²': '42 m²',
  'Single bed': 'Einbreitt rúm',
  'Double bed': 'Hjónarúm',
  'Double bed and sofa bed': 'Hjónarúm og svefnsófi',
  'Faces the glacier': 'Snýr að jöklinum',
  'Faces the mountain': 'Snýr að fjallinu',
  'Faces the sea': 'Snýr að sjónum',
  'ISK 19,900': '19.900 kr.',
  'ISK 34,900': '34.900 kr.',
  'ISK 52,900': '52.900 kr.',
  'Breakfast included': 'Morgunmatur innifalinn',
  Guests: 'Gestir',
  '1': '1',
  '2': '2',
  '4': '4',
  Size: 'Stærð',
  Bed: 'Rúm',
  Floor: 'Hæð',
  Downstairs: 'Neðri hæð',
  Upstairs: 'Efri hæð',
  'The other rooms': 'Hin herbergin',

  'One sentence about the food and who is welcome.':
    'Ein setning um matinn og hverjir eru velkomnir.',
  '18:00 - 21:00': '18:00 - 21:00',
  Starters: 'Forréttir',
  'Main courses': 'Aðalréttir',
  Desserts: 'Eftirréttir',
  'The first starter': 'Fyrsti forrétturinn',
  'The second starter': 'Annar forrétturinn',
  'The first main course': 'Fyrsti aðalrétturinn',
  'The second main course': 'Annar aðalrétturinn',
  'The first dessert': 'Fyrsti eftirrétturinn',
  'what is in it': 'hvað er í honum',
  'Tell us about allergies when you order.': 'Láttu okkur vita af ofnæmi þegar þú pantar.',
  Breakfast: 'Morgunmatur',
  'One sentence about breakfast.': 'Ein setning um morgunmatinn.',

  'Places we recommend to our guests.': 'Staðir sem við mælum með við gestina okkar.',
  'The first place': 'Fyrsti staðurinn',
  'The second place': 'Annar staðurinn',
  'The third place': 'Þriðji staðurinn',
  'The fourth place': 'Fjórði staðurinn',
  'how far': 'hversu langt',
  'One sentence about the place.': 'Ein setning um staðinn.',

  'We answer by email. Nothing is booked until you have confirmed our answer.':
    'Við svörum í tölvupósti. Ekkert er bókað fyrr en þú hefur staðfest svarið.',
  'Send enquiry': 'Senda fyrirspurn',
  'Thank you, we have your enquiry': 'Takk, fyrirspurnin er komin til okkar',

  'Street, postcode and town. When reception is open.':
    'Heimilisfang, póstnúmer og staður. Hvenær móttakan er opin.',
  'Open map': 'Opna kort',
  'By car': 'Á bíl',
  'By air': 'Með flugi',
  'By bus': 'Með rútu',
  'how long': 'hversu lengi',
  'One sentence about the way.': 'Ein setning um leiðina.',

  'Read this through and make it yours before the site goes live.':
    'Farðu yfir textann og lagaðu hann að þér áður en vefurinn fer í loftið.',
  'What you tell us': 'Það sem þú segir okkur',
  'What we keep': 'Hvað við geymum',
  'When you send us an enquiry we keep your name, your email address, the dates and what you write, so that we can answer you.':
    'Þegar þú sendir okkur fyrirspurn geymum við nafnið þitt, netfangið, dagana og það sem þú skrifar, til að geta svarað þér.',
  'How long': 'Hversu lengi',
  'We delete an enquiry when it is no longer needed. A booking is kept as long as the law on accounts requires.':
    'Við eyðum fyrirspurn þegar hennar er ekki lengur þörf. Bókun er geymd eins lengi og lög um bókhald krefjast.',
  'Who sees it': 'Hverjir sjá þetta',
  'Only the people who work at the hotel. We do not sell your details or use them for anything else.':
    'Aðeins þau sem vinna á hótelinu. Við seljum ekki upplýsingarnar þínar og notum þær ekki í neitt annað.',
  'Your rights': 'Réttur þinn',
  'You can ask to see what we have about you, have it corrected or have it deleted. Write to us or call us.':
    'Þú getur beðið um að sjá það sem við eigum um þig, fá það leiðrétt eða láta eyða því. Skrifaðu okkur eða hringdu.',
};

/** Where one English text needs two Icelandic ones: the field here, every other place above. */
export const ICELANDIC_IN: Readonly<Record<string, string>> = {
  'nearby.heading': 'Í nágrenninu',
};
