// Cast & Scene keeps all preset characters in one list, so every change rewrites
// the whole list. This add-on's writes run one after another: each reads the
// list only once the previous one has been saved, and none undoes another.

let tail = Promise.resolve();

export function enqueue(task) {
  const result = tail.then(task);
  tail = result.catch(() => {});
  return result;
}
