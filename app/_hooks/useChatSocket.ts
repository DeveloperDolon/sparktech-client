import { useSocketCall } from "../_contexts/SocketCallContext";

/**
 * Legacy wrapper preserved for backward compatibility.
 * Delegates to the shared SocketCallProvider connection (no duplicate sockets).
 */
export const useChatSocket = (_userId?: string) => {
  void _userId;
  const { socket, isConnected } = useSocketCall();
  return { socket, isConnected };
};
