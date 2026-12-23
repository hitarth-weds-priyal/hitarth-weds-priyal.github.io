// Everything about the weekend that can change. The invitation, the RSVP form and the family's list all read this file.
// ask: the things a guest ticks in the RSVP. Never change an id once replies exist.
window.WEDDING = {
  venue: { name: 'Treat Beach Resort & Spa', place: 'Gholvad, Maharashtra', map: 'https://maps.google.com/maps?q=Treat%20Beach%20Resort%20%26%20Spa%20Gholvad' },
  replyBy: '',                                        // e.g. '10 January'
  piano: true,                                        // true once piano.m4a and piano.mp3 are in place
  song: { id: 'QgaTQ5-XfMM', title: 'A Thousand Years, piano and cello, by The Piano Guys' },   // a YouTube video, played in YouTube's own player; null hides it
  danceFrames: 0,                                     // how many site/dance/fNN.webp there are; 0 hides the dance
  ask: [
    { id: 'lunch', short: 'Arrival and lunch', when: 'Saturday, from 11:30 am' },
    { id: 'toast', short: 'Toast and Tribute', when: 'Saturday, 5:30 pm' },
    { id: 'music', short: 'Music and DJ', when: 'Saturday night' },
    { id: 'stay', short: 'Staying the night', when: 'Saturday' },
    { id: 'breakfast', short: 'Breakfast', when: 'Sunday morning' },
  ],
};
