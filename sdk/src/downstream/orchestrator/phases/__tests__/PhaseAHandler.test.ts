
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { join } from 'node:path';
import { PlanningHandler } from '../PlanningHandler';
import { Phase } from '../../types';
import { FORCE_INLINE_MAX } from '../../utils/PromptHelpers';

describe('PlanningHandler', () => {
    let handler: PlanningHandler;
    let mockContext: any;
    let mockFsm: any;

    beforeEach(() => {
        mockFsm = {
            loadBacklog: vi.fn().mockReturnValue([{ id: 'F001', domain: 'hello_world_cli', dependencies: [] }]),
            updateFeatureStatus: vi.fn(),
            loadDevelopmentState: vi.fn().mockReturnValue([]),
            appendTasks: vi.fn(),
            loadBootstrapConfig: vi.fn().mockReturnValue({ steeringRules: [] }),
            saveBootstrapConfig: vi.fn(),
            appendDecision: vi.fn(),
            existScope: vi.fn().mockReturnValue(true),
            loadScope: vi.fn().mockReturnValue('test scope'),
            existRefinement: vi.fn().mockReturnValue(false),
            loadRefinement: vi.fn().mockReturnValue(''),
            loadSetupDecisions: vi.fn().mockReturnValue([]),
        };


        mockContext = {
            workingDir: '/test/working-dir',
            fsm: mockFsm,
            getActiveFeature: vi.fn().mockReturnValue({ id: 'F001', domain: 'hello_world_cli', dependencies: [] }),
            config: {
                projectPaths: ['/test/project'],
                scope: 'test scope',
            },
            extractTasksFromTacticalDesign: vi.fn(),
            invokeAgent: vi.fn().mockResolvedValue(undefined),
            updateState: vi.fn(),
            checkSpecFilesPresent: vi.fn().mockReturnValue(true),
        };

        handler = new PlanningHandler();
    });

    it('should successfully append tasks after recovery via agent if initial extraction fails', async () => {
        const mockTasks = [
            { taskId: 'T001', description: 'Task 1' },
            { taskId: 'T002', description: 'Task 2' },
        ];

        // First call to extractTasksFromTacticalDesign returns empty, simulating initial failure
        mockContext.extractTasksFromTacticalDesign.mockReturnValueOnce([]);

        // Scope refinement runs first when no feature task provenance exists;
        // the recovery invocation then simulates the agent writing task rows.
        let invocationCount = 0;
        mockContext.invokeAgent.mockImplementation(async () => {
            invocationCount++;
            if (invocationCount === 2) {
                mockFsm.loadDevelopmentState.mockReturnValueOnce(mockTasks.map((t: any) => ({
                    featureId: 'F001',
                    taskId: t.taskId,
                    project: 'project',
                    description: t.description,
                    domain: 'hello_world_cli',
                    currentPhase: '-' as const,
                    status: 'NOT_STARTED' as const,
                })));
            }
            return undefined;
        });

        const result = await handler.handle(Phase.PLANNING, mockContext);

        expect(result).not.toBe(Phase.HALTED);

        expect(mockContext.extractTasksFromTacticalDesign).toHaveBeenCalledTimes(1);
        expect(mockContext.invokeAgent).toHaveBeenCalledTimes(2);
        // Recovery path: agent writes directly to DEVELOPMENT-STATE.md, appendTasks is not called
        expect(mockFsm.appendTasks).not.toHaveBeenCalled();
    });

    it('should not append tasks if existing tasks are found for the feature', async () => {
        mockFsm.loadDevelopmentState.mockReturnValueOnce([
            { featureId: 'F001', taskId: 'T001', description: 'Existing Task', domain: 'hello_world_cli', project: 'project', status: 'NOT_STARTED' }
        ]);

        const result = await handler.handle(Phase.PLANNING, mockContext);

        expect(result).not.toBe(Phase.HALTED);
        expect(mockContext.extractTasksFromTacticalDesign).not.toHaveBeenCalled();
        expect(mockFsm.appendTasks).not.toHaveBeenCalled();
    });

    it('should halt if no active feature is found', async () => {
        mockContext.getActiveFeature.mockReturnValueOnce(null);

        const result = await handler.handle(Phase.PLANNING, mockContext);

        expect(result).toBe(Phase.HALTED);
        expect(mockFsm.appendTasks).not.toHaveBeenCalled();
    });

    it('continues from PLANNING and marks the next backlog feature IN_PROGRESS', async () => {
        mockContext.config = { ...mockContext.config, enableRefinement: true };
        mockFsm.loadDevelopmentState.mockReturnValue([
            { featureId: 'F001', taskId: 'T001', description: 'Existing Task', domain: 'hello_world_cli', project: 'project', status: 'NOT_STARTED' },
        ]);

        const result = await handler.handle(Phase.PLANNING, mockContext);

        expect(result).toBe(Phase.DEVELOPMENT);
        expect(mockFsm.updateFeatureStatus).toHaveBeenCalledWith('F001', 'IN_PROGRESS');
    });

    describe('complexity override in scope-refinement prompt', () => {
        beforeEach(() => {
            mockContext.checkSpecFilesPresent = vi.fn().mockReturnValue(false);
            mockContext.extractTasksFromTacticalDesign = vi.fn().mockReturnValue([
                { taskId: 'T001', description: 'Task', file: 'project' },
            ]);
        });

        it('includes LOW override rule when config.complexity is LOW', async () => {
            mockContext.config = { ...mockContext.config, complexity: 'LOW' };

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain('Keep analysis concise and produce only the two files listed above.');
            expect(invokedPrompt).toContain('<expected_outputs>');
            expect(invokedPrompt).toContain('003-${PROJECT_NAME}-tactical-design.md');
            expect(invokedPrompt).toContain('004-${PROJECT_NAME}-test-scenarios.md');
            expect(invokedPrompt).not.toContain('001-problem-space.md');
            expect(invokedPrompt).not.toContain('002-context-map.md');
            expect(invokedPrompt).toContain('Before writing any specification, run autonomous refinement');
            expect(invokedPrompt).not.toContain('all four autonomous document phases');
            expect(invokedPrompt).toContain('project-scoped Refinement Questions and Answers plus Tactical Design');
            expect(invokedPrompt).not.toContain('Socratic Questions');
            expect(invokedPrompt).not.toContain('the-grumpy-tech-lead');
            expect(invokedPrompt).not.toContain("For 'LOW'");
            expect(mockContext.invokeAgent.mock.calls[0][0].phaseKey).toBe('planning');
        });

        it('includes HIGH override rule when config.complexity is HIGH', async () => {
            mockContext.config = { ...mockContext.config, complexity: 'HIGH' };

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain('integrations, failure modes, security boundaries, concurrency, and compatibility risks');
            expect(invokedPrompt).toContain('Resolve refinement questions from scope and project evidence');
            expect(invokedPrompt).toContain('record each answer in every applicable `003-${PROJECT_NAME}-tactical-design.md`');
            expect(invokedPrompt).not.toContain('Socratic Questions');
            expect(invokedPrompt).not.toContain('the-grumpy-tech-lead');
            expect(invokedPrompt).not.toContain("For 'HIGH'");
        });

        it('uses AUTO complexity evaluation when config.complexity is undefined', async () => {
            mockContext.config = { ...mockContext.config, complexity: undefined };

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain('Evaluate complexity from requirement clarity');
            expect(invokedPrompt).toContain('Produce only 003–004 artifacts by default.');
            expect(invokedPrompt).toContain('Produce 001–002 artifacts when <project_paths> contains 2+ projects, or when the scope identifies 3+ distinct integration points spanning 2+ modules and 2+ architectural layers');
        });

        it('limits only 001 output document to INLINE_THRESHOLD characters so 002 can hold multi-service contracts and sagas', async () => {
            mockContext.checkSpecFilesPresent = vi.fn().mockReturnValue(false);
            mockContext.extractTasksFromTacticalDesign = vi.fn().mockReturnValue([
                { taskId: 'T001', description: 'Task', file: 'project' },
            ]);

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            const outputLines = invokedPrompt.split('\n');
            const problemSpaceLine = outputLines.find((line) => line.includes('001-problem-space.md'));
            const contextMapLine = outputLines.find((line) => line.includes('002-context-map.md'));
            const tacticalDesignLine = outputLines.find((line) => line.includes('003-${PROJECT_NAME}-tactical-design.md'));
            const testScenariosLine = outputLines.find((line) => line.includes('004-${PROJECT_NAME}-test-scenarios.md'));

            expect(problemSpaceLine).toContain('maximum 5000 characters');
            expect(contextMapLine).not.toContain('maximum 5000 characters');
            expect(contextMapLine).toContain('transport contracts');
            expect(tacticalDesignLine).not.toContain('maximum 5000 characters');
            expect(testScenariosLine).not.toContain('maximum 5000 characters');
        });

        it('includes Phase 3 Reconciliation Gate guidance and avoids stale Task admission rule label', async () => {
            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain('Phase 3 Reconciliation Gate');
            expect(invokedPrompt).not.toContain('Task admission rule');
            expect(invokedPrompt).toContain('only when every project implements it');
        });

        it('reloads latest scope from SCOPE.md via fsm.loadScope', async () => {
            mockFsm.existScope.mockReturnValue(true);
            mockFsm.loadScope.mockReturnValue('updated business requirements');

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(mockContext.config.scope).toBe('updated business requirements');
            expect(invokedPrompt).not.toContain('<refinement_rules>');
            expect(invokedPrompt).not.toContain('REFINEMENT.md');
            expect(invokedPrompt).toContain(`<planning_source file="${join('docs', 'product', 'SCOPE.md')}">\n<scope>`);
            expect(invokedPrompt).toContain('```markdown\nupdated business requirements');
        });

        it.each([
            ['SCOPE.md', false],
            ['REFINEMENT.md', true],
        ])('identifies %s when the selected content exceeds FORCE_INLINE_MAX', async (fileName, isRefinement) => {
            mockFsm.existRefinement.mockReturnValue(isRefinement);
            mockFsm.loadScope.mockReturnValue('a'.repeat(FORCE_INLINE_MAX + 1));
            mockFsm.loadRefinement.mockReturnValue('b'.repeat(FORCE_INLINE_MAX + 1));

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain(`<planning_source file="${join('docs', 'product', fileName)}">\n<scope_ref>`);
            expect(invokedPrompt).toContain(`Read file: \`${join(mockContext.workingDir, 'docs', 'product', fileName)}\``);
            expect(invokedPrompt).not.toContain('<scope>\n```markdown');
        });

        it('throws error if SCOPE.md does not exist', async () => {
            mockFsm.existScope.mockReturnValue(false);

            await expect(handler.handle(Phase.PLANNING, mockContext)).rejects.toThrow('Scope file (SCOPE.md) does not exist');
        });

        it('throws error if SCOPE.md is empty', async () => {
            mockFsm.existScope.mockReturnValue(true);
            mockFsm.loadScope.mockReturnValue('');

            await expect(handler.handle(Phase.PLANNING, mockContext)).rejects.toThrow('Scope file (SCOPE.md) is empty');
        });

        it('uses REFINEMENT.md as the exclusive planning source when it exists', async () => {
            mockFsm.existRefinement.mockReturnValue(true);
            mockFsm.loadRefinement.mockReturnValue('# Refinement Content\n- Decision 1');
            mockFsm.loadScope.mockReturnValue('scope content must not be used');

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(mockContext.config.scope).toBe('# Refinement Content\n- Decision 1');
            expect(invokedPrompt).toContain(`<planning_source file="${join('docs', 'product', 'REFINEMENT.md')}">\n<scope>`);
            expect(invokedPrompt).toContain('# Refinement Content\n- Decision 1');
            expect(invokedPrompt).toContain('<refinement_rules>');
            expect(invokedPrompt).not.toContain('is named `REFINEMENT.md`');
            expect(invokedPrompt).not.toContain('SCOPE.md');
            expect(invokedPrompt).not.toContain('<refinement_context>');
            expect(invokedPrompt).not.toContain('scope content must not be used');
        });

        it('identifies the selected file relative to the workspace when productDir is configured', async () => {
            mockContext.config.productDir = join(mockContext.workingDir, 'planning', 'product files');

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain(`<planning_source file="${join('planning', 'product files', 'SCOPE.md')}">\n<scope>`);
        });
    });

    describe('developer session management', () => {
        beforeEach(() => {
            mockContext.checkSpecFilesPresent = vi.fn().mockReturnValue(false);
            mockContext.extractTasksFromTacticalDesign = vi.fn().mockReturnValue([
                { taskId: 'T001', description: 'Task', file: 'project' },
            ]);
            mockContext.getDeveloperSession = vi.fn();
            mockContext.setDeveloperSession = vi.fn();
        });

        it('queries session ignoring featureId (passing empty string / no specific feature) and uses full prompt when no session exists', async () => {
            mockContext.getDeveloperSession.mockReturnValue(undefined);
            mockContext.invokeAgent.mockResolvedValue({
                success: true,
                session: { id: 'PLANNING-SESSION-1' },
                raw: '',
            });

            await handler.handle(Phase.PLANNING, mockContext);

            expect(mockContext.getDeveloperSession).toHaveBeenCalledWith(
                'harness-kit:software-architect',
                undefined,
                Phase.PLANNING
            );

            const invokeCall = mockContext.invokeAgent.mock.calls[0][0];
            expect(invokeCall.session).toBeUndefined();
            expect(invokeCall.prompt).toContain('<scope>');
            expect(invokeCall.prompt).toContain('test scope');
            expect(invokeCall.prompt).toContain('<project_paths>');

            expect(mockContext.setDeveloperSession).toHaveBeenCalledWith({
                featureId: '',
                agent: 'harness-kit:software-architect',
                session: { id: 'PLANNING-SESSION-1' },
                phase: Phase.PLANNING,
            });
        });

        it('uses feature-focused prompt and passes session when developer session exists', async () => {
            const existingSession = { id: 'PLANNING-SESSION-1' };
            mockContext.getDeveloperSession.mockReturnValue(existingSession);
            mockContext.invokeAgent.mockResolvedValue({
                success: true,
                session: { id: 'PLANNING-SESSION-2' },
                raw: '',
            });

            await handler.handle(Phase.PLANNING, mockContext);

            expect(mockContext.getDeveloperSession).toHaveBeenCalledWith(
                'harness-kit:software-architect',
                undefined,
                Phase.PLANNING
            );

            const invokeCall = mockContext.invokeAgent.mock.calls[0][0];
            expect(invokeCall.session).toEqual(existingSession);
            expect(invokeCall.prompt).toContain('<target_feature>');
            expect(invokeCall.prompt).toContain('ID: F001');
            expect(invokeCall.prompt).toContain('<project_paths>');
            expect(invokeCall.prompt).toContain('PROJECT NAME RULE');
            expect(invokeCall.prompt).toContain('<scope>\n```markdown\ntest scope');
            expect(invokeCall.prompt).not.toContain('<refinement_rules>');
            expect(invokeCall.prompt).toContain('<context_anchors>');
            expect(invokeCall.prompt).toContain('SCOPE.md');
            expect(invokeCall.prompt).toContain(join(mockContext.workingDir, 'docs', 'specs', 'hello_world_cli'));
            expect(invokeCall.prompt).toContain('/test/project');

            expect(mockContext.setDeveloperSession).toHaveBeenCalledWith({
                featureId: '',
                agent: 'harness-kit:software-architect',
                session: { id: 'PLANNING-SESSION-2' },
                phase: Phase.PLANNING,
            });
        });

        it('uses only REFINEMENT.md in the feature-focused prompt when it exists', async () => {
            mockFsm.existRefinement.mockReturnValue(true);
            mockFsm.loadRefinement.mockReturnValue('# Refinement Content\n- Decision 1');
            mockContext.getDeveloperSession = vi.fn().mockReturnValue({ id: 'PLANNING-SESSION-1' });

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain(`<planning_source file="${join('docs', 'product', 'REFINEMENT.md')}">`);
            expect(invokedPrompt).toContain('<scope>\n```markdown\n# Refinement Content\n- Decision 1');
            expect(invokedPrompt).toContain('<refinement_rules>');
            expect(invokedPrompt).not.toContain('SCOPE.md');
        });

        it('supports buildFeatureScopeRefinementPrompt with LOW complexity override', async () => {
            mockContext.config = { ...mockContext.config, complexity: 'LOW' };
            mockContext.getDeveloperSession.mockReturnValue({ id: 'PREV-SESSION' });

            await handler.handle(Phase.PLANNING, mockContext);

            const invokedPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string;
            expect(invokedPrompt).toContain('Keep analysis concise and produce only the two files listed above.');
            expect(invokedPrompt).toContain('<expected_outputs>');
            expect(invokedPrompt).toContain('003-${PROJECT_NAME}-tactical-design.md');
            expect(invokedPrompt).toContain('004-${PROJECT_NAME}-test-scenarios.md');
            expect(invokedPrompt).not.toContain('001-problem-space.md');
            expect(invokedPrompt).not.toContain('002-context-map.md');
            expect(invokedPrompt).toContain('<target_feature>');
            expect(invokedPrompt).toContain('PROJECT NAME RULE');
            expect(invokedPrompt).toContain('<scope>\n```markdown\ntest scope');
        });

        it('references the selected document when it exceeds the inline limit in a resumed session', async () => {
            mockContext.getDeveloperSession.mockReturnValue({ id: 'PREV-SESSION' });
            mockFsm.existRefinement.mockReturnValue(true);
            mockFsm.loadRefinement.mockReturnValue('a'.repeat(FORCE_INLINE_MAX + 1));

            await handler.handle(Phase.PLANNING, mockContext);

            const { prompt } = mockContext.invokeAgent.mock.calls[0][0];
            expect(prompt).toContain('<scope_ref>');
            expect(prompt).toContain(`Read file: \`${join(mockContext.workingDir, 'docs', 'product', 'REFINEMENT.md')}\``);
            expect(prompt).not.toContain('<scope>\n```markdown');
        });
    });

    it('resolves concrete 003 tactical design filenames in recoverTasksViaAgent when present on disk', async () => {
        const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
        const { tmpdir } = await import('node:os');
        const tempDir = mkdtempSync(join(tmpdir(), 'phaseA-test-'));
        mockContext.workingDir = tempDir;
        const specsDir = join(tempDir, 'docs', 'specs', 'hello_world_cli');
        mkdirSync(specsDir, { recursive: true });
        writeFileSync(join(specsDir, '003-cli-tactical-design.md'), '# Tactical');

        mockContext.checkSpecFilesPresent.mockReturnValue(true);
        mockContext.extractTasksFromTacticalDesign.mockReturnValue([]);
        let callCount = 0;
        mockContext.invokeAgent.mockImplementation(async () => {
            callCount++;
            return { success: true, stdout: '', stderr: '', raw: '' };
        });
        mockFsm.loadDevelopmentState
            .mockReturnValueOnce([])
            .mockReturnValueOnce([])
            .mockReturnValue([{ featureId: 'F001', taskId: 'T01', description: 'Recovered' }]);

        await handler.handle(Phase.PLANNING, mockContext);

        expect(callCount).toBe(2);
        const prompt = mockContext.invokeAgent.mock.calls[1][0].prompt as string;
        expect(prompt).toContain('003-cli-tactical-design.md');
        expect(prompt).not.toContain('003-*-tactical-design.md');
        rmSync(tempDir, { recursive: true, force: true });
    });

});
