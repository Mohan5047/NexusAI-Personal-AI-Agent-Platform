import { useNexus } from './useNexus';

export function useConversations() {
  const {
    state,
    isGeneratingReply,
    createConversation,
    selectConversation,
    deleteConversation,
    clearConversationMessages,
    sendMessage,
    regenerateLastReply,
  } = useNexus();

  const activeConversation =
    state.conversations.find((c) => c.id === state.activeConversationId) ??
    state.conversations[0] ??
    null;

  return {
    conversations: state.conversations,
    activeConversation,
    activeConversationId: state.activeConversationId,
    isGeneratingReply,
    createConversation,
    selectConversation,
    deleteConversation,
    clearConversationMessages,
    sendMessage,
    regenerateLastReply,
  };
}
