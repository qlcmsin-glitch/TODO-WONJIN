import { database } from "./firebase.js";
import {
  ref,
  onValue,
  set,
  update,
  remove,
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js";

const todosRef = ref(database, "todos");

export function subscribeTodos(callback) {
  return onValue(todosRef, (snapshot) => {
    callback(snapshot.val() || {});
  });
}

export async function saveAllTodos(todos) {
  await set(todosRef, todos);
}

export async function addTodoToDb(dateKey, todo) {
  await set(ref(database, `todos/${dateKey}/${todo.id}`), todo);
}

export async function updateTodoInDb(dateKey, id, data) {
  await update(ref(database, `todos/${dateKey}/${id}`), data);
}

export async function deleteTodoFromDb(dateKey, id) {
  await remove(ref(database, `todos/${dateKey}/${id}`));
}

export async function deleteDateFromDb(dateKey) {
  await remove(ref(database, `todos/${dateKey}`));
}
