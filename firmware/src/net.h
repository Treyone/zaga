#pragma once
#include <stdint.h>

#include "buffer.h"

struct RuntimeConfig {
  uint32_t sendIntervalMs;
  uint32_t sampleHz;
};

void netBegin(SampleBuffer* buffer, RuntimeConfig* config, uint32_t bootId);
// À appeler à chaque tour de loop()
void netLoop();
// Envoie les mesures en attente (appelé tous les sendIntervalMs)
void netSendPending();
bool netHasClient();
