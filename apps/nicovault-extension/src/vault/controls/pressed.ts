export const pressed = (isPressed: boolean): "true" | "false" => {
  if (isPressed) {
    return "true";
  }
  return "false";
};
