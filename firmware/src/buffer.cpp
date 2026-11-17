#include "buffer.h"

#include <stdlib.h>

bool SampleBuffer::begin(uint32_t capacity) {
  data_ = static_cast<Sample*>(malloc(sizeof(Sample) * capacity));
  capacity_ = data_ ? capacity : 0;
  return data_ != nullptr;
}

void SampleBuffer::push(Sample& s) {
  s.seq = nextSeq_;
  data_[nextSeq_ % capacity_] = s;
  nextSeq_++;
  dropOverwritten();
}

void SampleBuffer::dropOverwritten() {
  if (nextSeq_ <= capacity_) return;
  uint32_t oldest = nextSeq_ - capacity_;
  if (firstUnacked_ < oldest) firstUnacked_ = oldest;
  if (sendCursor_ < oldest) sendCursor_ = oldest;
}

const Sample* SampleBuffer::nextToSend() {
  if (!hasUnsent()) return nullptr;
  return &data_[sendCursor_ % capacity_];
}

bool SampleBuffer::ack(uint32_t seq) {
  if (seq >= nextSeq_ || seq + 1 <= firstUnacked_) return false;
  firstUnacked_ = seq + 1;
  if (sendCursor_ < firstUnacked_) sendCursor_ = firstUnacked_;
  return true;
}
