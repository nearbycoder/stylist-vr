// Odette's first lesson. `say` is spoken, so it never names a button. The
// board under it shows what to press for the hands the player really has.
const use = (bare, pinch, press) => (bare ? pinch : press)

export const lines = {
  welcome:
    'Welcome to Velour. I’m Odette, and this is your chair. Get comfortable. You can stay seated, everything you need is within reach. When you’re ready, ring the brass bell beside you.',
  fit: 'Before we begin, let’s make the salon fit you. If the room feels too tall, or too small, change your height. And if you’d like longer arms, I can arrange that too.',
  touch:
    'This is Sofia, your very first client. Always begin with your hands. Reach out, and run your fingers through her hair.',
  turn: 'You will want to see her from every side. Take hold of the chair, and turn her around.',
  walk: 'Or, walk around her yourself. Your tools will follow you. Come back whenever you like.',
  takeBrush: 'Good. Your tools are on the stand next to you. Reach over and take the brush.',
  brush: 'There is nothing to press. Just touch the brush to her hair, and draw it down, nice and slow.',
  lift: 'Now your other hand. Take a lock of hair between your fingers, and lift it away from her head.',
  takeScissors: 'You’re a natural. Put the brush back, and pick up the scissors.',
  cut: 'Lift a lock with one hand, and snip the ends with the other. Go on. Be brave.',
  undo: 'A little too brave? Every stylist gets one of those. Look at your wrist, like you’re checking the time, and undo it.',
  card: 'That card is what Sofia asked for. She wants to be a redhead. Tap copper on the card.',
  takeTint: 'I’ve opened the right drawer. Take the tint brush.',
  dip: 'Your free hand is holding the palette. Dip your brush in the copper.',
  paint: 'Beautiful. Now paint it on. Follow her hair from the roots down to the ends.',
  reveal:
    'Oh, she is going to love that. Let me finish the back and set her waves. When you’re ready to show her, ring the bell.',
  photo: 'Look at her smile. Take the camera from the shelf, point it at Sofia, and keep the moment.',
  ready:
    'That’s everything I can teach you from here. Touch, turn, lift, and make it yours. Ring the bell whenever you’re ready for your next client.',
  goodbye: 'The chair is yours. Call me if you need me.',
}

export const praises = ['Lovely.', 'Just like that.', 'Perfect.', 'You have good hands.', 'Beautiful.']

export const steps = [
  {
    id: 'welcome',
    title: 'Ring the bell',
    text: (bare) =>
      use(
        bare,
        'Tap the brass bell with your fingertips.',
        'Reach down and tap the brass bell with your hand.',
      ),
    hint: 'Follow the gold arrow. The bell is on the wooden shelf, below the card.',
  },
  {
    id: 'fit',
    title: 'Make it fit you',
    text: () => 'Point at a button and pinch or press. You can stay seated or stand.',
    hint: 'Leave these alone if the room already feels right. They are also in the menu, under Comfort.',
  },
  {
    id: 'touch',
    title: 'Run your fingers through her hair',
    text: () => 'Reach forward with open hands. Nothing to press.',
    hint: 'Lean in until your hand is touching her hair, then move it slowly.',
  },
  {
    id: 'turn',
    title: 'Turn the chair',
    text: (bare) =>
      use(
        bare,
        'Make a fist by her shoulder and pull sideways. Move up or down to change the height.',
        'Hold the grip near her shoulder and pull sideways. Move up or down to change the height.',
      ),
    hint: 'Hold on, swing your arm around her, then let go and grab again.',
  },
  {
    id: 'walk',
    title: 'Walk around her',
    text: (bare) =>
      use(
        bare,
        'Take a step or two around the chair.',
        'Push the left stick to walk. The right stick turns you.',
      ),
    hint: 'You never have to walk. Skip this step if you prefer to stay in one place.',
  },
  {
    id: 'takeBrush',
    title: 'Take the brush',
    text: (bare) =>
      use(
        bare,
        'Reach into the tray and pinch the brush.',
        'Reach into the tray and squeeze the grip or trigger.',
      ),
    hint: 'It is the wide paddle brush. You can keep holding it without squeezing.',
  },
  {
    id: 'brush',
    title: 'Brush from the roots to the ends',
    text: () => 'Touch the brush to her hair and draw it down. Nothing to press.',
    hint: 'The bristles need to touch. Follow a lock all the way to its tip.',
  },
  {
    id: 'lift',
    title: 'Lift a lock with your free hand',
    text: (bare) =>
      use(
        bare,
        'Pinch some hair and hold on while you lift.',
        'Reach into her hair, hold the trigger, and lift.',
      ),
    hint: 'Use the hand without the brush. Hold on for a moment.',
  },
  {
    id: 'takeScissors',
    title: 'Swap the brush for scissors',
    text: (bare) =>
      use(
        bare,
        'Pinch the scissors. The brush goes back by itself.',
        'Reach for the scissors and squeeze. The brush goes back by itself.',
      ),
    hint: 'The scissors are at the top of the Essentials drawer.',
  },
  {
    id: 'cut',
    title: 'Snip the ends',
    text: (bare) =>
      use(
        bare,
        'Hold a lock with one hand. Put the blades on it and pinch to close them.',
        'Hold a lock with one hand. Put the blades on it and pull the trigger.',
      ),
    hint: 'The tips of the blades do the cutting. Touch them to the hair first.',
  },
  {
    id: 'undo',
    title: 'Undo it on your wrist',
    text: () => 'Raise your other wrist and turn it toward you. Tap Undo.',
    hint: 'Hold your arm across your chest, with the back of your hand facing you.',
  },
  {
    id: 'card',
    title: 'Read the card',
    text: () => 'Tap “Copper” on Sofia’s card. You can also point at it and pinch or press.',
    hint: 'The card stands above the bell.',
  },
  {
    id: 'takeTint',
    title: 'Take the tint brush',
    text: () => 'It is waiting in the tray.',
    hint: 'Look for the gold ring in the tray.',
  },
  {
    id: 'dip',
    title: 'Dip into the copper',
    text: () => 'Hold out your free hand to see the palette. Touch the brush to the copper pot.',
    hint: 'Copper is in the top row. The arrow is right above it.',
  },
  {
    id: 'paint',
    title: 'Paint her hair copper',
    text: (bare) =>
      use(
        bare,
        'Pinch to press the brush down, then sweep it over the hair.',
        'Hold the trigger and sweep the brush over the hair.',
      ),
    hint: 'Long strokes cover more. Turn the chair to reach the sides.',
  },
  {
    id: 'reveal',
    title: 'Show Sofia her new look',
    text: () => 'Take a look from every side. Ring the bell when you are ready.',
    hint: 'The bell is on the shelf below her card.',
  },
  {
    id: 'photo',
    title: 'Take her portrait',
    text: (bare) =>
      use(
        bare,
        'Pick up the camera, aim it at Sofia, and pinch.',
        'Pick up the camera, aim it at Sofia, and pull the trigger.',
      ),
    hint: 'The camera is next to the bell.',
  },
  {
    id: 'ready',
    title: 'The chair is yours',
    text: () =>
      'Ring the bell for your next client. Bookings, your salon and settings are under Menu on your wrist.',
    hint: 'You can replay this lesson from the menu at any time.',
  },
]
