#pragma once
#include "sample.h"

// Tampon circulaire en RAM. Les mesures restent jusqu'à ce que le serveur
// les confirme (ack). Si le tampon est plein, les plus anciennes sont écrasées.
class SampleBuffer {
 public:
  bool begin(uint32_t capacity);

  // Ajoute une mesure et lui attribue son numéro de séquence.
  void push(Sample& s);

  // Prochaine mesure à envoyer, ou nullptr s'il n'y en a pas.
  const Sample* nextToSend();
  void markSent() { sendCursor_++; }

  // Le serveur a reçu toutes les mesures jusqu'à seq inclus.
  // Retourne true si des mesures ont été nouvellement confirmées.
  bool ack(uint32_t seq);

  // Recommence l'envoi à partir de la première mesure non confirmée.
  void rewind() { sendCursor_ = firstUnacked_; }

  // Plus ancienne mesure encore renvoyable : tout ce qui précède est confirmé ou écrasé
  uint32_t firstUnacked() const { return firstUnacked_; }
  uint32_t pendingCount() const { return nextSeq_ - firstUnacked_; }
  bool hasUnsent() const { return sendCursor_ < nextSeq_; }
  bool hasUnacked() const { return firstUnacked_ < nextSeq_; }

 private:
  void dropOverwritten();

  Sample* data_ = nullptr;
  uint32_t capacity_ = 0;
  uint32_t nextSeq_ = 0;       // seq de la prochaine mesure
  uint32_t firstUnacked_ = 0;  // plus petite seq non confirmée
  uint32_t sendCursor_ = 0;    // prochaine seq à envoyer
};
