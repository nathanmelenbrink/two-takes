import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  initializeFirestore, persistentLocalCache, collection, doc, setDoc, onSnapshot, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyASsjBNTggIfmqdiQwg2m6R8nQhknEi8WQ',
  authDomain: 'two-takes-badce9.firebaseapp.com',
  projectId: 'two-takes-badce9',
  storageBucket: 'two-takes-badce9.firebasestorage.app',
  messagingSenderId: '142569281835',
  appId: '1:142569281835:web:2883200dfdc40009e08d6e'
};

const app = initializeApp(firebaseConfig);
// Local cache: the app opens instantly and keeps working offline; writes sync when back online.
const db = initializeFirestore(app, { localCache: persistentLocalCache() });
const titlesRef = collection(db, 'titles');

// Optional ids are only written when known, so a merge never erases a stored one.
const titleFields = title => ({
  title: title.title,
  year: title.year || null,
  kind: title.kind === 'movie' ? 'movie' : 'series',
  genres: title.genres || [],
  ...(title.imdbID ? { imdbID: title.imdbID } : {}),
  ...(title.watchmodeID ? { watchmodeID: title.watchmodeID } : {})
});

// Each title is one document (id = title id) holding both people's responses.
// Rows are returned in the same shape the old CSV used, so the app logic is unchanged.
export function subscribe(onRows, onError) {
  return onSnapshot(titlesRef, { includeMetadataChanges: true }, snapshot => {
    const rows = snapshot.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title || '',
        year: data.year ?? '',
        kind: data.kind || 'series',
        genres: (data.genres || []).join('|'),
        imdbID: data.imdbID || '',
        watchmodeID: data.watchmodeID || '',
        you_status: data.you_status || '', you_score: data.you_score ?? '',
        ji_status: data.ji_status || '', ji_score: data.ji_score ?? ''
      };
    });
    onRows(rows, { pending: snapshot.metadata.hasPendingWrites, fromCache: snapshot.metadata.fromCache });
  }, onError);
}

export function saveRating(title, person, status, score) {
  return setDoc(doc(titlesRef, title.id), {
    ...titleFields(title),
    [`${person}_status`]: status,
    [`${person}_score`]: status === 'rated' ? score : null,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export function clearRating(title, person) {
  return setDoc(doc(titlesRef, title.id), {
    [`${person}_status`]: null, [`${person}_score`]: null, updatedAt: serverTimestamp()
  }, { merge: true });
}

export function addTitle(title) {
  return setDoc(doc(titlesRef, title.id), { ...titleFields(title), updatedAt: serverTimestamp() }, { merge: true });
}
