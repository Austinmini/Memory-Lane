import React, { useLayoutEffect, useRef, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Colors, Radius, Spacing, Typography, resolveMemoryImageSource } from '../constants';
import type { MemoryRecord } from '../db/types';
import { speakMemory } from '../services/speechService';
import { ActionButton } from './ActionButton';
import { usePlayback } from './usePlayback';

interface MemoryCarouselProps {
  memories: MemoryRecord[];
  onPhotoChange: () => void;
}

export function MemoryCarousel({ memories, onPhotoChange }: MemoryCarouselProps) {
  const { width, fontScale } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList<MemoryRecord>>(null);
  const { isPlaying, start, stop } = usePlayback();
  const cardWidth = measuredWidth || Math.min(width - Spacing.md * 2, 568);
  const activeIndex = Math.min(index, Math.max(0, memories.length - 1));
  const memory = memories[activeIndex];
  const photoHeight = Math.min(320, Math.round(cardWidth * 0.62));
  const stackControls = cardWidth / fontScale < 200;

  useLayoutEffect(() => {
    list.current?.scrollToOffset({ offset: activeIndex * cardWidth, animated: false });
  }, [activeIndex, cardWidth]);

  function select(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= memories.length || nextIndex === activeIndex) return;
    stop();
    setIndex(nextIndex);
    onPhotoChange();
  }

  return (
    <View style={styles.carousel} onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}>
      <Text style={styles.position} accessibilityLiveRegion="polite">
        {activeIndex + 1} of {memories.length}
      </Text>
      <FlatList
        ref={list}
        data={memories}
        horizontal
        pagingEnabled
        style={styles.photos}
        showsHorizontalScrollIndicator={false}
        keyExtractor={memory => memory.id}
        extraData={activeIndex}
        getItemLayout={(_, position) => ({ index: position, length: cardWidth, offset: position * cardWidth })}
        onMomentumScrollEnd={({ nativeEvent }) => {
          const nextIndex = Math.round(nativeEvent.contentOffset.x / cardWidth);
          if (nextIndex >= 0 && nextIndex < memories.length && nextIndex !== activeIndex) {
            stop();
            setIndex(nextIndex);
          }
        }}
        renderItem={({ item, index: position }) => {
          const image = resolveMemoryImageSource(item.localImageUri);
          const hidden = position !== activeIndex;
          return (
            <View
              style={[styles.photoFrame, { width: cardWidth, height: photoHeight }]}
              accessibilityElementsHidden={hidden}
              importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            >
              {image ? (
                <Image source={image} accessibilityLabel={item.title} style={styles.photo} resizeMode="cover" />
              ) : (
                <Text style={styles.relationship}>No photo</Text>
              )}
            </View>
          );
        }}
      />
      <View>
        <Text accessibilityRole="header" style={styles.name}>{memory.title}</Text>
        {!!memory.relationship && <Text style={styles.relationship}>{memory.relationship}</Text>}
      </View>
      {!!memory.story && <Text style={styles.story}>{memory.story}</Text>}
      <ActionButton
        label={isPlaying ? 'Stop story' : 'Listen to story'}
        variant="primary"
        onPress={isPlaying ? stop : () => start((callbacks, signal) =>
          speakMemory(memory.title, memory.relationship, memory.story, callbacks, signal))}
      />
      <View style={[styles.navigation, stackControls && styles.stacked]}>
        <ActionButton
          label="‹ Previous"
          accessibilityLabel="Previous memory"
          disabled={activeIndex === 0}
          onPress={() => select(activeIndex - 1)}
          style={!stackControls && styles.navAction}
        />
        <ActionButton
          label="Next ›"
          accessibilityLabel="Next memory"
          disabled={activeIndex === memories.length - 1}
          onPress={() => select(activeIndex + 1)}
          style={!stackControls && styles.navAction}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: { gap: Spacing.md },
  position: { ...Typography.caption, color: Colors.textSecondary, alignSelf: 'flex-end' },
  photos: { flexGrow: 0 },
  photoFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceTonal,
    overflow: 'hidden',
  },
  photo: { width: '100%', height: '100%' },
  name: { ...Typography.h2, color: Colors.textPrimary },
  relationship: { ...Typography.body, color: Colors.textSecondary },
  story: { ...Typography.body, color: Colors.textPrimary },
  navigation: { flexDirection: 'row', gap: Spacing.sm },
  stacked: { flexDirection: 'column' },
  navAction: { flex: 1, minWidth: 0 },
});
