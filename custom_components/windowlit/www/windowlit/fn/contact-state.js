// Home Assistant may update the socket before it replaces the state object.
export const offline = h => h?.connected === false || h?.connection?.connected === false;
