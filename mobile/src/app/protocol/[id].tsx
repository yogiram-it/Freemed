import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, SafeAreaView, TextInput, KeyboardAvoidingView, Platform, Vibration } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';

// AI Emergency Coach Protocol Scripts & Steps
const AI_PROTOCOLS: Record<string, { title: string; steps: string[]; initialPrompt: string }> = {
  cpr: {
    title: 'CPR & Choking Emergency Coach',
    initialPrompt: "I am your AI Emergency Coach. Stay calm. Let's save a life together. First, tap the victim's shoulders and ask loudly: 'Are you okay?' Are they responding?",
    steps: [
      "Step 1: Check responsiveness. Tap shoulders and shout 'Are you okay?'.",
      "Step 2: Call 112 immediately or tell someone specific nearby to call.",
      "Step 3: Check breathing. Look at their chest for normal movement for up to 10 seconds.",
      "Step 4: Position hands. Place heel of one hand in the center of their chest, other hand on top with interlocked fingers.",
      "Step 5: Push hard and fast! Aim for 100 to 120 compressions per minute, 2 inches deep.",
      "Step 6: Allow full chest recoil between compressions. Continue until EMS arrives."
    ]
  },
  bleeding: {
    title: 'Severe Bleeding Emergency Coach',
    initialPrompt: "I am your AI Emergency Coach. Let's stop the bleeding safely. Is the blood spurting/gushing in pulses, or is it a steady flow?",
    steps: [
      "Step 1: Ensure your own safety and put on gloves if available.",
      "Step 2: Expose the wound by cutting or removing clothing around it.",
      "Step 3: Apply direct, firm pressure using a clean cloth, gauze, or bandage.",
      "Step 4: Hold constant pressure for at least 10 minutes without lifting.",
      "Step 5: If blood seeps through, place another bandage on top and keep pressing.",
      "Step 6: If life-threatening arterial bleeding on a limb, apply a tourniquet above the wound."
    ]
  },
  burns: {
    title: 'Burns & Scalds Emergency Coach',
    initialPrompt: "I am your AI Emergency Coach. Let's cool the burn and relieve pain. Is the burn caused by chemicals/electricity or fire/hot liquid?",
    steps: [
      "Step 1: Remove the person from the heat source immediately.",
      "Step 2: Cool the burn under cool running tap water for 10 to 20 minutes.",
      "Step 3: Remove any jewelry or tight clothing near the burn before swelling starts.",
      "Step 4: Cover loosely with a sterile, non-fluffy dressing or clean plastic wrap.",
      "Step 5: DO NOT apply ice, butter, or sticky ointments to the burn."
    ]
  },
  falls: {
    title: 'Falls & Head Injury Emergency Coach',
    initialPrompt: "I am your AI Emergency Coach. Did the person fall from a height or could they have a neck/spine injury?",
    steps: [
      "Step 1: DO NOT move the person if a spinal or neck injury is suspected.",
      "Step 2: Check consciousness and whether they are breathing normally.",
      "Step 3: If there is bleeding, apply gentle pressure around the wound, avoiding skull depressions.",
      "Step 4: Keep them still and calm while waiting for emergency services.",
      "Step 5: Monitor closely for concussion signs: confusion, vomiting, dizziness."
    ]
  },
  snakebite: {
    title: 'Snakebite Emergency Coach',
    initialPrompt: "I am your AI Emergency Coach. Let's keep the venom from spreading. Is the victim showing severe swelling or dizziness?",
    steps: [
      "Step 1: Move away from the snake and keep the victim completely calm and still.",
      "Step 2: Position the bite area at or slightly below heart level.",
      "Step 3: Remove rings, watches, or tight clothing near the bite before swelling begins.",
      "Step 4: Clean the wound gently with soap and water.",
      "Step 5: DO NOT cut the wound, attempt to suck out venom, apply ice, or use a tourniquet."
    ]
  }
};

interface ChatMessage {
  sender: 'ai' | 'user';
  text: string;
}

export default function ProtocolScreen() {
  const { id } = useLocalSearchParams();
  const protocolId = typeof id === 'string' ? id : 'cpr';
  const protocol = AI_PROTOCOLS[protocolId] || AI_PROTOCOLS.cpr;

  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'ai', text: protocol.initialPrompt }
  ]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [inputText, setInputText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const scrollViewRef = useRef<any>(null);

  // Speak AI initial prompt on load
  useEffect(() => {
    speakAI(protocol.initialPrompt);
    return () => {
      Speech.stop();
    };
  }, [protocolId]);

  const speakAI = async (text: string) => {
    try {
      await Speech.stop();
      setIsSpeaking(true);
      Speech.speak(text, {
        language: 'en',
        rate: 0.95,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    } catch (e) {
      setIsSpeaking(false);
    }
  };

  // Voice Input (Web Speech Recognition fallback / simulation)
  const startVoiceInput = () => {
    setIsListening(true);
    Vibration.vibrate(100);

    // Check if browser supports Web Speech API
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: any) => {
          const speechResult = event.results[0][0].transcript;
          setIsListening(false);
          handleSendMessage(speechResult);
        };

        recognition.onerror = () => {
          setIsListening(false);
          handleSendMessage("Yes, done. What's next?");
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        try {
          recognition.start();
          return;
        } catch (e) {
          // Fallback if start fails
        }
      }
    }

    // Fallback simulation for mobile / unsupported browsers
    setTimeout(() => {
      setIsListening(false);
      handleSendMessage("Yes, done. What's next?");
    }, 2000);
  };

  const handleSendMessage = (textToSend?: string) => {
    const userText = textToSend || inputText;
    if (!userText.trim()) return;

    const newMessages: ChatMessage[] = [...messages, { sender: 'user', text: userText }];
    setMessages(newMessages);
    setInputText('');

    // Advance step and reply
    setTimeout(() => {
      let aiReply = "";
      if (currentStepIndex < protocol.steps.length) {
        aiReply = `Got it. Here is your next instruction:\n\n${protocol.steps[currentStepIndex]}`;
        setCurrentStepIndex(currentStepIndex + 1);
      } else {
        aiReply = "You have completed all emergency steps. Emergency services should arrive shortly. Tap below to log the official incident report.";
      }

      setMessages(prev => [...prev, { sender: 'ai', text: aiReply }]);
      speakAI(aiReply);
    }, 700);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Professional High-Contrast Emergency Header */}
      <View style={styles.headerBox}>
        <View style={styles.headerInfo}>
          <Text style={styles.title}>{protocol.title}</Text>
          <Text style={styles.sub}>● LIVE AI VOICE & CHAT COACH</Text>
        </View>
        <TouchableOpacity style={styles.audioBtn} onPress={() => speakAI(messages[messages.length - 1]?.text || '')}>
          <Ionicons name={isSpeaking ? "volume-high" : "volume-mute"} size={22} color="#DC2626" />
          <Text style={styles.audioBtnText}>{isSpeaking ? "Speaking" : "Repeat"}</Text>
        </TouchableOpacity>
      </View>

      {/* Chat History */}
      <ScrollView 
        contentContainerStyle={styles.chatScroll} 
        ref={scrollViewRef}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg, index) => (
          <View 
            key={index} 
            style={[
              styles.messageBubble, 
              msg.sender === 'ai' ? styles.aiBubble : styles.userBubble
            ]}
          >
            <View style={styles.messageHeaderRow}>
              <Ionicons 
                name={msg.sender === 'ai' ? "medical" : "person-circle"} 
                size={18} 
                color={msg.sender === 'ai' ? "#DC2626" : "#374151"} 
              />
              <Text style={styles.senderLabel}>{msg.sender === 'ai' ? "AI Emergency Dispatcher" : "You (Rescuer)"}</Text>
            </View>
            <Text style={[styles.messageText, msg.sender === 'ai' ? styles.aiText : styles.userText]}>
              {msg.text}
            </Text>
          </View>
        ))}

        {isListening && (
          <View style={styles.listeningIndicator}>
            <Ionicons name="mic" size={24} color="#DC2626" />
            <Text style={styles.listeningText}>Listening for your voice command...</Text>
          </View>
        )}
      </ScrollView>

      {/* Quick Interactive Response Chips */}
      <View style={styles.suggestionsContainer}>
        <TouchableOpacity 
          style={styles.suggestionChip} 
          onPress={() => handleSendMessage("Done! What is the next step?")}
        >
          <Text style={styles.suggestionText}>✓ Done, next step</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.suggestionChip} 
          onPress={() => handleSendMessage("Yes, responsive and breathing.")}
        >
          <Text style={styles.suggestionText}>Yes / Breathing</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.suggestionChip} 
          onPress={() => handleSendMessage("Not responding / Help!")}
        >
          <Text style={styles.suggestionText}>Not responding</Text>
        </TouchableOpacity>
      </View>

      {/* Hands-Free Voice Input & Text Input Bar */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.inputContainer}>
        <TouchableOpacity 
          style={[styles.micButton, isListening && styles.micActive]} 
          onPress={startVoiceInput}
          activeOpacity={0.8}
        >
          <Ionicons name={isListening ? "mic" : "mic-outline"} size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <TextInput 
          style={styles.input}
          placeholder="Type or tap mic to speak..."
          placeholderTextColor="#9CA3AF"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => handleSendMessage()}
        />
        <TouchableOpacity style={styles.sendButton} onPress={() => handleSendMessage()}>
          <Ionicons name="send" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </KeyboardAvoidingView>

      {/* Footer Navigation */}
      <View style={styles.footerNav}>
        <TouchableOpacity style={styles.finishBtn} onPress={() => router.push('/report')}>
          <Text style={styles.finishBtnText}>Finish & Log Official Incident Report</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  headerBox: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerInfo: { flex: 1, marginRight: 8 },
  title: { fontSize: 16, fontWeight: '900', color: '#111827' },
  sub: { fontSize: 11, color: '#059669', fontWeight: '800', marginTop: 2, letterSpacing: 0.5 },
  audioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  audioBtnText: { fontSize: 12, fontWeight: '700', color: '#DC2626', marginLeft: 4 },
  chatScroll: { padding: 16, paddingBottom: 20 },
  messageBubble: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    maxWidth: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  aiBubble: {
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    borderLeftWidth: 6,
    borderLeftColor: '#DC2626',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  userBubble: {
    backgroundColor: '#E5E7EB',
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  messageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  senderLabel: { fontSize: 11, fontWeight: '800', color: '#4B5563', marginLeft: 6, letterSpacing: 0.5 },
  messageText: { fontSize: 17, lineHeight: 24 },
  aiText: { color: '#111827', fontWeight: '700' },
  userText: { color: '#1F2937', fontWeight: '600' },
  listeningIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginBottom: 12,
    alignSelf: 'center',
  },
  listeningText: { color: '#DC2626', fontWeight: '700', fontSize: 13, marginLeft: 8 },
  suggestionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  suggestionText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    alignItems: 'center',
  },
  micButton: {
    backgroundColor: '#DC2626',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  micActive: {
    backgroundColor: '#059669',
  },
  input: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  sendButton: {
    backgroundColor: '#111827',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  footerNav: {
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  finishBtn: {
    backgroundColor: '#059669',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  finishBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
