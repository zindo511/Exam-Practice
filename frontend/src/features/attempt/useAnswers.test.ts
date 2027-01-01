// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/http';
import { saveAnswer, type AttemptQuestion } from './api';
import { AUTOSAVE_MS, saveStateOf, useAnswers } from './useAnswers';

vi.mock('./api', async (importOriginal) => ({
    ...await importOriginal<typeof import('./api')>(),
    saveAnswer: vi.fn(),
}));
const save = vi.mocked(saveAnswer);

const blank = { selectedOption: null, selectedOptions: null, trueFalse: null, textAnswer: null };
const questions = [
    { ...blank, questionId: 1, type: 'SINGLE_CHOICE' },
    { ...blank, questionId: 2, type: 'SHORT_ANSWER', textAnswer: 'cũ' },
    { ...blank, questionId: 3, type: 'MULTIPLE_CHOICE', selectedOptions: [0, 2] },
] as unknown as AttemptQuestion[];

const networkError = () => new ApiError(0, 'NETWORK_ERROR', 'Mất mạng');
const onFinished = vi.fn();
const open = (active = true) => renderHook(() => useAnswers(9, questions, active, onFinished)).result;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
    vi.useFakeTimers();
    save.mockReset().mockResolvedValue(undefined);
    onFinished.mockReset();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

it('mở lại trang thì lấy đáp án server đang giữ, và không gửi lại gì', async () => {
    const result = open();
    expect(result.current.state.answers).toEqual({ 2: 'cũ', 3: [0, 2] });
    await wait(AUTOSAVE_MS * 2);
    expect(save).not.toHaveBeenCalled();
});

it('chọn thì lưu ngay; bấm lại đáp án đã lưu thì không gửi nữa', async () => {
    const result = open();
    act(() => result.current.choose(1, 0));
    await wait(0);
    act(() => result.current.choose(1, 0));
    await wait(0);
    expect(save).toHaveBeenCalledExactlyOnceWith(9, 1, 0);
    expect(saveStateOf(result.current.state, 1)).toBe('saved');
});

it('lưu lỗi thì tự gửi lại định kỳ đáp án mới nhất tới khi được', async () => {
    save.mockRejectedValueOnce(networkError());
    const result = open();
    act(() => result.current.choose(1, 1));
    await wait(0);
    expect(result.current.failedPositions).toEqual([1]);

    await wait(AUTOSAVE_MS);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(9, 1, 1);
    expect(result.current.failedPositions).toEqual([]);
    await wait(AUTOSAVE_MS);
    expect(save).toHaveBeenCalledTimes(2);
});

it('có mạng trở lại thì gửi ngay; câu nhiều đáp án đã bỏ chọn hết gửi mảng rỗng', async () => {
    save.mockRejectedValueOnce(networkError());
    const result = open();
    act(() => result.current.choose(3, []));
    await wait(0);
    act(() => void window.dispatchEvent(new Event('online')));
    await wait(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(9, 3, []);
    expect(result.current.state.answers[3]).toBeUndefined();
});

it('F5 khi vừa gõ xong thì gửi ngay, không đợi ngừng gõ', async () => {
    const result = open();
    act(() => result.current.type(2, 'mới'));
    expect(save).not.toHaveBeenCalled();
    act(() => void window.dispatchEvent(new Event('beforeunload')));
    await wait(0);
    expect(save).toHaveBeenCalledExactlyOnceWith(9, 2, 'mới');
});

it('gõ liên tục không ngừng vẫn được lưu định kỳ', async () => {
    const result = open();
    let text = '';
    for (let ms = 0; ms <= AUTOSAVE_MS; ms += 500) {
        text += 'a';
        act(() => result.current.type(2, text));
        await wait(500);
    }
    expect(save).toHaveBeenCalledTimes(1);
});

it('gõ tiếp khi lần lưu trước chưa xong thì bản cuối vẫn được gửi sau', async () => {
    let finish = () => {};
    save.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    const result = open();
    act(() => result.current.type(2, 'a'));
    await wait(1000);
    act(() => result.current.type(2, 'ab'));
    await wait(1000);
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await wait(0);
    expect(save).toHaveBeenLastCalledWith(9, 2, 'ab');
    expect(saveStateOf(result.current.state, 2)).toBe('saved');
});

it('trước khi nộp thì thử lại câu lỗi và báo câu vẫn chưa lưu được', async () => {
    save.mockRejectedValue(networkError());
    const result = open(false);
    act(() => result.current.choose(1, 1));
    const settled = act(() => result.current.settle());
    await vi.advanceTimersByTimeAsync(0);
    expect(await settled).toEqual([1]);
});

it('bài đã kết thúc thì báo ra ngoài và không thử lại', async () => {
    save.mockRejectedValue(new ApiError(409, 'ATTEMPT_LOCKED', 'Bài đã bị khóa'));
    const result = open();
    act(() => result.current.choose(1, 1));
    await wait(AUTOSAVE_MS * 2);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.failedPositions).toEqual([]);
});
