import type { Activity } from '../domain/types';

// Extend this finite library with new stable IDs. User goals are stored separately.
export const activities: readonly Activity[] = [
  { id:'read-pages', title:'Read a few pages', firstStep:'Open your book.', description:'One page is a perfectly good beginning.', category:'learn', minutes:10, icon:'book' },
  { id:'draw-nearby', title:'Draw something nearby', firstStep:'Find a pen and a scrap of paper.', description:'A mug, a window, a little doodle. Yours to make.', category:'create', minutes:10, icon:'pencil' },
  { id:'move-your-way', title:'Move in your own way', firstStep:'Choose one comfortable movement.', description:'A seated movement, a stretch, or a little dance.', category:'move', minutes:5, icon:'move' },
  { id:'quiet-moment', title:'Take a quiet moment', firstStep:'Get comfortable and put the phone down.', description:'Let yourself pause. Nothing to accomplish.', category:'rest', minutes:5, icon:'sun' },
  { id:'check-in', title:'Check in with someone', firstStep:'Choose someone you would like to talk to.', description:'A conversation, a call, or a thoughtful message.', category:'connect', minutes:10, icon:'message' },
  { id:'play-music', title:'Make a little music', firstStep:'Pick up an instrument or use your voice.', description:'Try one chord, one rhythm, or a favorite song.', category:'create', minutes:10, icon:'music' },
  { id:'walk-a-little', title:'Take a change of scene', firstStep:'Choose a familiar place you can go.', description:'A little walk, a different room, or a seat by a window.', category:'move', minutes:10, icon:'move' },
  { id:'learn-something', title:'Explore one question', firstStep:'Write down something you are curious about.', description:'Find one answer in a book, a lesson, or a conversation.', category:'learn', minutes:20, icon:'book' },
  { id:'make-snack', title:'Make a simple snack', firstStep:'See what you have to hand.', description:'Assemble something you enjoy, then take a real break.', category:'create', minutes:10, icon:'coffee' },
  { id:'share-story', title:'Share a story', firstStep:'Ask someone about a good memory.', description:'Listen, tell your own, and let the conversation wander.', category:'connect', minutes:10, icon:'message' },
  { id:'paper-thoughts', title:'Put your thoughts on paper', firstStep:'Find a piece of paper.', description:'A list, a few words, or a sketch. Keep it for yourself.', category:'rest', minutes:5, icon:'pencil' },
  { id:'practice-skill', title:'Practice a small skill', firstStep:'Pick one thing you would like to get better at.', description:'A few new words, a trick, or a step in a project.', category:'learn', minutes:10, icon:'sparkles' },
  { id:'listen-song', title:'Really listen to a song', firstStep:'Choose one song you love.', description:'Let the music be the whole activity. Intentional phone use counts.', category:'rest', minutes:5, icon:'music' },
  { id:'make-something', title:'Start a tiny project', firstStep:'Choose the very first piece.', description:'Fold paper, write a few lines, or make something with what you have.', category:'create', minutes:20, icon:'sparkles' },
  { id:'hang-out', title:'Make time to hang out', firstStep:'Ask someone if they have a little time.', description:'A shared snack, a game, or just being together.', category:'connect', minutes:20, icon:'message' },
] as const;
