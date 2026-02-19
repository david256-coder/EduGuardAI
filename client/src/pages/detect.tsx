import { useState, useRef, useCallback, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient, getAuthHeaders } from "@/lib/queryClient";
import { RetroTerminalHeader, RetroStatusIndicator, RetroTag } from "@/components/retro-decorations";
import { FileSearch, Upload, Cpu, AlertTriangle, Loader2, X, FileText, Send, RotateCcw, Sparkles, HelpCircle, PenLine, CheckCircle2, ShieldCheck, ShieldAlert, Shield, Languages } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const analysisSchema = z.object({
  content: z.string().min(50, "Content must be at least 50 characters"),
});

const submissionSchema = z.object({
  studentName: z.string().min(1, "Student name is required"),
  studentEmail: z.string().email("Valid email required").optional().or(z.literal("")),
  courseName: z.string().min(1, "Course name is required"),
  assignmentTitle: z.string().min(1, "Assignment title is required"),
  department: z.string().min(1, "Department is required"),
});

type AnalysisFormData = z.infer<typeof analysisSchema>;
type SubmissionFormData = z.infer<typeof submissionSchema>;

interface AnalysisResult {
  aiScore: number;
  confidenceLow: number;
  confidenceHigh: number;
  severityLevel: string;
  flaggedSections: Array<{ text: string; reason: string; confidence: number }>;
  analysisReport: {
    summary: string;
    patterns: string[];
    recommendation: string;
  };
}

interface Policy {
  id: number;
  name: string;
  description: string | null;
  department: string | null;
  allowedUseCase: string;
  maxAiScore: number | null;
  isActive: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];
const ACCEPTED_EXTENSIONS = ".pdf,.docx,.txt";

export default function DetectPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [mode, setMode] = useState<"paste" | "upload">("paste");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [uploadFileInfo, setUploadFileInfo] = useState<{ fileName?: string; fileType?: string; fileSize?: number } | null>(null);
  const [analyzedContent, setAnalyzedContent] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [selectedPolicyId, setSelectedPolicyId] = useState<number | null>(null);
  const [language, setLanguage] = useState<"english" | "hindi">("english");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analysisForm = useForm<AnalysisFormData>({
    resolver: zodResolver(analysisSchema),
    defaultValues: { content: "" },
  });

  const submissionForm = useForm<SubmissionFormData>({
    resolver: zodResolver(submissionSchema),
    defaultValues: {
      studentName: "",
      studentEmail: "",
      courseName: "",
      assignmentTitle: "",
      department: "Computer Science",
    },
  });

  const watchedDepartment = submissionForm.watch("department");

  const { data: departmentPolicies = [] } = useQuery<Policy[]>({
    queryKey: ["/api/policies/department", watchedDepartment],
    queryFn: async () => {
      if (!watchedDepartment) return [];
      const res = await apiRequest("GET", `/api/policies/department/${encodeURIComponent(watchedDepartment)}`);
      return res.json();
    },
    enabled: !!watchedDepartment && !!result,
  });

  useEffect(() => {
    setSelectedPolicyId(null);
  }, [watchedDepartment]);

  const selectedPolicy = departmentPolicies.find(p => p.id === selectedPolicyId) || null;

  const getPolicyCompliance = () => {
    if (!result || !selectedPolicy || !selectedPolicy.maxAiScore) return null;
    const compliant = result.aiScore <= selectedPolicy.maxAiScore;
    return {
      compliant,
      policyName: selectedPolicy.name,
      maxScore: selectedPolicy.maxAiScore,
      actualScore: result.aiScore,
    };
  };

  const policyCompliance = getPolicyCompliance();

  const handleAnalysisSuccess = (data: any) => {
    setAnalyzing(false);
    setResult({
      aiScore: data.aiScore,
      confidenceLow: data.confidenceLow,
      confidenceHigh: data.confidenceHigh,
      severityLevel: data.severityLevel,
      flaggedSections: data.flaggedSections || [],
      analysisReport: data.analysisReport || {},
    });
    if (data.extractedText) {
      setExtractedText(data.extractedText);
    }
    if (data.fileName) {
      setUploadFileInfo({ fileName: data.fileName, fileType: data.fileType, fileSize: data.fileSize });
    }
    toast({ title: "Analysis Complete", description: `AI Involvement Score: ${data.aiScore}%` });
  };

  const handleAnalysisError = (error: Error) => {
    setAnalyzing(false);
    toast({ title: "Analysis Failed", description: error.message, variant: "destructive" });
  };

  const textAnalysisMutation = useMutation({
    mutationFn: async (data: AnalysisFormData) => {
      setAnalyzing(true);
      setAnalyzedContent(data.content);
      const res = await apiRequest("POST", "/api/detect", { content: data.content, language });
      return res.json();
    },
    onSuccess: handleAnalysisSuccess,
    onError: handleAnalysisError,
  });

  const uploadAnalysisMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error("No file selected");
      setAnalyzing(true);

      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("language", language);

      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/detect/upload", {
        method: "POST",
        headers: authHeaders,
        body: formData,
      });
      if (!res.ok) {
        const text = (await res.text()) || res.statusText;
        throw new Error(`${res.status}: ${text}`);
      }
      return res.json();
    },
    onSuccess: handleAnalysisSuccess,
    onError: handleAnalysisError,
  });

  const handleFinalSubmit = async (formData: SubmissionFormData) => {
    if (!result || submitted) return;
    setSubmitting(true);
    try {
      const content = extractedText || analyzedContent || "";
      const payload: any = {
        ...formData,
        content,
        language,
        analysisResult: result,
      };
      if (selectedPolicyId) {
        payload.policyId = selectedPolicyId;
      }
      if (uploadFileInfo) {
        payload.fileName = uploadFileInfo.fileName;
        payload.fileType = uploadFileInfo.fileType;
        payload.fileSize = uploadFileInfo.fileSize;
      }
      await apiRequest("POST", "/api/submissions/with-analysis", payload);
      setSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["/api/submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({ title: "Submission Successful", description: "Your work has been submitted for review." });
    } catch (err: any) {
      toast({ title: "Submission Failed", description: err.message || "Could not submit.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const onAnalyzeText = (data: AnalysisFormData) => {
    setResult(null);
    setExtractedText(null);
    setUploadFileInfo(null);
    setAnalyzedContent(null);
    setSubmitted(false);
    setChatMessages([]);
    setChatInput("");
    setSelectedPolicyId(null);
    submissionForm.reset();
    textAnalysisMutation.mutate(data);
  };

  const onAnalyzeUpload = () => {
    if (!selectedFile) {
      toast({ title: "No file selected", description: "Please select a file to upload.", variant: "destructive" });
      return;
    }
    setResult(null);
    setExtractedText(null);
    setUploadFileInfo(null);
    setAnalyzedContent(null);
    setSubmitted(false);
    setChatMessages([]);
    setChatInput("");
    setSelectedPolicyId(null);
    submissionForm.reset();
    uploadAnalysisMutation.mutate();
  };

  const handleFileSelect = useCallback((file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type) && !file.name.match(/\.(pdf|docx|txt)$/i)) {
      toast({ title: "Invalid file type", description: "Please upload a .pdf, .docx, or .txt file.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "File too large", description: "Maximum file size is 10MB.", variant: "destructive" });
      return;
    }
    setSelectedFile(file);
  }, [toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading]);

  const getSubmittedContent = () => {
    if (extractedText) return extractedText;
    return analyzedContent || "";
  };

  const sendChatMessage = async (message: string) => {
    if (!message.trim() || !result || chatLoading) return;

    const userMessage = { role: "user" as const, content: message.trim() };
    const updatedMessages = [...chatMessages, userMessage];
    setChatMessages(updatedMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      const contentText = getSubmittedContent();
      const res = await apiRequest("POST", "/api/assist/coach", {
        content: contentText.substring(0, 50000),
        analysisResult: result,
        messages: updatedMessages,
      });
      const data = await res.json();
      setChatMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err: any) {
      const errMsg = err?.message || "Unknown error";
      console.error("Coach chat error:", errMsg);
      setChatMessages(prev => [...prev, { role: "assistant", content: `Sorry, something went wrong. Please try again. (${errMsg})` }]);
    } finally {
      setChatLoading(false);
    }
  };

  const quickActions = [
    { label: "Explain flagged sections", icon: HelpCircle, prompt: "Can you explain why each flagged section was detected as AI-generated? What specific patterns triggered the flags?" },
    { label: "Suggest rewrites", icon: PenLine, prompt: "Please suggest rewritten versions of the flagged sections that would sound more natural and personal while keeping the same meaning." },
    { label: "How to lower my score", icon: Sparkles, prompt: "What are the top 3 things I can do right now to make my writing sound more human and lower the AI detection score?" },
  ];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="retro-heading text-3xl" data-testid="text-detect-title">AI Detection Engine</h2>
        <p className="text-xs font-mono text-muted-foreground mt-1">
          Analyze your text for AI-generated content, then submit for review when ready
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Card>
            <RetroTerminalHeader title="Analyze Content" />
            <CardContent className="p-5">
              <div className="mb-4">
                <label className="text-xs font-mono text-muted-foreground mb-2 flex items-center gap-1.5">
                  <Languages className="w-3.5 h-3.5" />
                  Submission Language
                </label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={language === "english" ? "default" : "outline"}
                    size="sm"
                    className="flex-1 text-xs font-mono"
                    onClick={() => setLanguage("english")}
                    data-testid="button-lang-english"
                  >
                    English
                  </Button>
                  <Button
                    type="button"
                    variant={language === "hindi" ? "default" : "outline"}
                    size="sm"
                    className="flex-1 text-xs font-mono"
                    onClick={() => setLanguage("hindi")}
                    data-testid="button-lang-hindi"
                  >
                    हिंदी (Hindi)
                  </Button>
                </div>
                {language === "hindi" && (
                  <p className="text-[10px] font-mono text-muted-foreground mt-1.5">
                    Supports Devanagari script, romanized Hindi, and Hindi-English (Hinglish) mixed content
                  </p>
                )}
              </div>

              <div className="flex gap-2 mb-4">
                <Button
                  type="button"
                  variant={mode === "paste" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setMode("paste")}
                  data-testid="button-paste-tab"
                >
                  <FileSearch className="w-4 h-4 mr-2" />
                  Paste Text
                </Button>
                <Button
                  type="button"
                  variant={mode === "upload" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setMode("upload")}
                  data-testid="button-upload-tab"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Upload File
                </Button>
              </div>

              {mode === "paste" ? (
                <Form {...analysisForm} key="analysis-form">
                  <form onSubmit={analysisForm.handleSubmit(onAnalyzeText)} className="space-y-4">
                    <FormField
                      control={analysisForm.control}
                      name="content"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-mono">Your Content</FormLabel>
                          <FormControl>
                            <Textarea
                              {...field}
                              placeholder={language === "hindi"
                                ? "अपना सबमिशन कंटेंट यहाँ पेस्ट करें... (Paste your Hindi/Hinglish content here)"
                                : "Paste your submission content here to check for AI-generated patterns..."}
                              className="min-h-[250px] font-mono text-xs resize-none"
                              data-testid="textarea-content"
                            />
                          </FormControl>
                          <FormMessage className="text-[10px]" />
                          <p className="text-[10px] text-muted-foreground font-mono">
                            {field.value.length} characters | Min 50 required
                          </p>
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      disabled={analyzing}
                      className="w-full"
                      data-testid="button-analyze"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Cpu className="w-4 h-4 mr-2" />
                          Run AI Analysis
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-mono mb-2">Upload Document</p>
                    <div
                      className={`border-2 border-dashed rounded-md p-6 text-center cursor-pointer transition-colors ${
                        dragOver
                          ? "border-primary bg-primary/5"
                          : selectedFile
                            ? "border-green-500/50 bg-green-500/5"
                            : "border-border hover:border-muted-foreground"
                      }`}
                      onClick={() => fileInputRef.current?.click()}
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      data-testid="dropzone-file"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPTED_EXTENSIONS}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileSelect(file);
                          e.target.blur();
                        }}
                        data-testid="input-file-upload"
                      />
                      {selectedFile ? (
                        <div className="space-y-2">
                          <FileText className="w-8 h-8 mx-auto text-green-500" />
                          <div className="space-y-1">
                            <p className="text-xs font-mono font-semibold" data-testid="text-file-name">
                              {selectedFile.name}
                            </p>
                            <p className="text-[10px] font-mono text-muted-foreground" data-testid="text-file-info">
                              {selectedFile.type || "unknown"} | {formatFileSize(selectedFile.size)}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedFile(null);
                              setExtractedText(null);
                              if (fileInputRef.current) fileInputRef.current.value = "";
                            }}
                            data-testid="button-remove-file"
                          >
                            <X className="w-3 h-3 mr-1" />
                            <span className="text-xs font-mono">Remove</span>
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                          <p className="text-xs font-mono text-muted-foreground">
                            Click or drag & drop a file here
                          </p>
                          <p className="text-[10px] font-mono text-muted-foreground">
                            .pdf, .docx, .txt (max 10MB)
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={onAnalyzeUpload}
                    disabled={analyzing || !selectedFile}
                    className="w-full"
                    data-testid="button-upload-analyze"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading & Analyzing...
                      </>
                    ) : (
                      <>
                        <Cpu className="w-4 h-4 mr-2" />
                        Upload & Run AI Analysis
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {result && !submitted && (
            <Card>
              <RetroTerminalHeader title="Submit for Review" />
              <CardContent className="p-5">
                <p className="text-xs font-mono text-muted-foreground mb-4">
                  Fill in your details below to formally submit this work for faculty review.
                </p>
                <Form {...submissionForm} key="submission-form">
                  <form onSubmit={submissionForm.handleSubmit(handleFinalSubmit)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={submissionForm.control}
                        name="studentName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-mono">Student Name</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="John Doe" data-testid="input-student-name" />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={submissionForm.control}
                        name="studentEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-mono">Email (optional)</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="student@univ.edu" data-testid="input-student-email" />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={submissionForm.control}
                        name="courseName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-mono">Course Name</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="CS301 - AI Ethics" data-testid="input-course-name" />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={submissionForm.control}
                        name="assignmentTitle"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-mono">Assignment Title</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Essay #3" data-testid="input-assignment-title" />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={submissionForm.control}
                      name="department"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-mono">Department</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-department">
                                <SelectValue placeholder="Select department" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Computer Science">Computer Science</SelectItem>
                              <SelectItem value="Engineering">Engineering</SelectItem>
                              <SelectItem value="Mathematics">Mathematics</SelectItem>
                              <SelectItem value="Physics">Physics</SelectItem>
                              <SelectItem value="Humanities">Humanities</SelectItem>
                              <SelectItem value="Business">Business</SelectItem>
                              <SelectItem value="General">General</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage className="text-[10px]" />
                        </FormItem>
                      )}
                    />

                    {departmentPolicies.length > 0 && (
                      <div className="space-y-2">
                        <label className="text-xs font-mono">Validate Against Policy</label>
                        <Select
                          value={selectedPolicyId ? String(selectedPolicyId) : "none"}
                          onValueChange={(val) => setSelectedPolicyId(val === "none" ? null : Number(val))}
                        >
                          <SelectTrigger data-testid="select-policy">
                            <SelectValue placeholder="Select a policy to validate against" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No specific policy</SelectItem>
                            {departmentPolicies.map((policy) => (
                              <SelectItem key={policy.id} value={String(policy.id)}>
                                {policy.name} (max {policy.maxAiScore}%)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedPolicy && (
                          <div className="text-[10px] font-mono text-muted-foreground space-y-1 p-2 border border-border rounded-md bg-muted/30">
                            <p><span className="text-primary">Policy:</span> {selectedPolicy.name}</p>
                            {selectedPolicy.description && (
                              <p><span className="text-primary">Description:</span> {selectedPolicy.description}</p>
                            )}
                            <p><span className="text-primary">Allowed use:</span> {selectedPolicy.allowedUseCase}</p>
                            <p><span className="text-primary">Max AI score:</span> {selectedPolicy.maxAiScore}%</p>
                          </div>
                        )}
                        {policyCompliance && (
                          <div className={`flex items-center gap-2 p-2 border rounded-md text-xs font-mono ${
                            policyCompliance.compliant
                              ? "border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400"
                              : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                          }`}>
                            {policyCompliance.compliant ? (
                              <ShieldCheck className="w-4 h-4 shrink-0" />
                            ) : (
                              <ShieldAlert className="w-4 h-4 shrink-0" />
                            )}
                            <span>
                              {policyCompliance.compliant
                                ? `Compliant: Score ${policyCompliance.actualScore}% is within the ${policyCompliance.maxScore}% threshold`
                                : `Violation: Score ${policyCompliance.actualScore}% exceeds the ${policyCompliance.maxScore}% threshold`
                              }
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {departmentPolicies.length === 0 && watchedDepartment && result && (
                      <div className="flex items-center gap-2 p-2 border border-border rounded-md text-[10px] font-mono text-muted-foreground">
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        <span>No active policies found for {watchedDepartment}</span>
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={submitting}
                      className="w-full"
                      data-testid="button-final-submit"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Submit for Review
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          {analyzing && (
            <Card>
              <RetroTerminalHeader title="Processing" status="active" />
              <CardContent className="p-5 space-y-3">
                <div className="font-mono text-xs space-y-1">
                  <p className="text-primary">[1/4] Loading document...</p>
                  <p className="text-primary">[2/4] Running pattern analysis...</p>
                  <p className="text-yellow-500">[3/4] Computing AI involvement score...</p>
                  <p className="text-muted-foreground">[4/4] Generating evidence report...</p>
                </div>
                <Progress value={65} className="h-2" />
              </CardContent>
            </Card>
          )}

          {extractedText && !analyzing && (
            <Card>
              <RetroTerminalHeader title="Extracted Text Preview" />
              <CardContent className="p-5">
                <Textarea
                  value={extractedText.substring(0, 2000) + (extractedText.length > 2000 ? "..." : "")}
                  readOnly
                  className="min-h-[120px] font-mono text-xs resize-none"
                  data-testid="textarea-extracted-text"
                />
                <p className="text-[10px] text-muted-foreground font-mono mt-1">
                  {extractedText.length} characters extracted from file
                </p>
              </CardContent>
            </Card>
          )}

          {result && (
            <>
              <Card>
                <RetroTerminalHeader
                  title="Analysis Result"
                  status={result.severityLevel === "critical" ? "error" : "active"}
                />
                <CardContent className="p-5 space-y-4">
                  <div className="text-center">
                    <p className="text-xs font-mono text-muted-foreground mb-1">AI Involvement Score</p>
                    <p className="retro-heading text-5xl text-center" data-testid="text-ai-score">
                      {result.aiScore}%
                    </p>
                    <p className="text-[10px] font-mono text-muted-foreground mt-1">
                      Confidence: [{result.confidenceLow}% - {result.confidenceHigh}%]
                    </p>
                  </div>
                  <RetroStatusIndicator value={result.aiScore} />
                  <div className="flex items-center justify-center gap-2">
                    <Badge
                      variant={
                        result.severityLevel === "critical" ? "destructive" :
                        result.severityLevel === "high" ? "destructive" :
                        result.severityLevel === "moderate" ? "outline" :
                        "secondary"
                      }
                      className="font-mono text-[10px]"
                      data-testid="badge-severity"
                    >
                      SEVERITY: {result.severityLevel?.toUpperCase()}
                    </Badge>
                  </div>

                  {submitted && (
                    <div className="flex items-center justify-center gap-2 p-3 border border-green-500/30 bg-green-500/10 rounded-md">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <p className="text-xs font-mono text-green-500">Submitted successfully</p>
                    </div>
                  )}
                  <p className="text-[10px] font-mono text-muted-foreground text-center">
                    {submitted ? "Your submission is now visible to faculty." : "Review your results. Fill in your details on the left to submit for review."}
                  </p>
                </CardContent>
              </Card>

              {result.analysisReport && (
                <Card>
                  <RetroTerminalHeader title="Evidence Report" />
                  <CardContent className="p-5 space-y-3">
                    <div>
                      <p className="text-xs font-mono text-primary mb-1">[SUMMARY]</p>
                      <p className="text-xs font-mono text-muted-foreground" data-testid="text-analysis-summary">
                        {result.analysisReport.summary}
                      </p>
                    </div>
                    {result.analysisReport.patterns && result.analysisReport.patterns.length > 0 && (
                      <div>
                        <p className="text-xs font-mono text-primary mb-1">[PATTERNS DETECTED]</p>
                        <ul className="space-y-1">
                          {result.analysisReport.patterns.map((p: string, i: number) => (
                            <li key={i} className="text-xs font-mono text-muted-foreground flex items-start gap-2">
                              <span className="text-yellow-500 shrink-0">*</span>
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-mono text-primary mb-1">[RECOMMENDATION]</p>
                      <p className="text-xs font-mono text-muted-foreground" data-testid="text-recommendation">
                        {result.analysisReport.recommendation}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {result.flaggedSections && result.flaggedSections.length > 0 && (
                <Card>
                  <RetroTerminalHeader title="Flagged Sections" status="error" />
                  <CardContent className="p-5 space-y-3">
                    {result.flaggedSections.map((s: any, i: number) => (
                      <div key={i} className="border border-border rounded-md p-3">
                        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                          <RetroTag label={`Section ${i + 1}`} variant="warning" />
                          <span className="text-[10px] font-mono text-muted-foreground">
                            Confidence: {s.confidence}%
                          </span>
                        </div>
                        <p className="text-xs font-mono text-foreground mb-1 border-l-2 border-yellow-500 pl-2">
                          "{s.text?.substring(0, 200)}{s.text?.length > 200 ? "..." : ""}"
                        </p>
                        <p className="text-[10px] font-mono text-muted-foreground mt-1">
                          <AlertTriangle className="w-3 h-3 inline mr-1" />
                          {s.reason}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card data-testid="card-coach-chat">
                <RetroTerminalHeader title="Writing Coach" status="active" />
                <CardContent className="p-5 space-y-4">
                  <p className="text-xs font-mono text-muted-foreground">
                    Ask the AI coach to help you improve your writing and reduce flagged sections.
                  </p>

                  {chatMessages.length === 0 && (
                    <div className="space-y-2" data-testid="quick-actions">
                      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Quick Actions</p>
                      <div className="flex flex-col gap-2">
                        {quickActions.map((action) => (
                          <Button
                            key={action.label}
                            variant="outline"
                            className="justify-start gap-2 text-xs font-mono"
                            onClick={() => sendChatMessage(action.prompt)}
                            disabled={chatLoading}
                            data-testid={`button-quick-${action.label.toLowerCase().replace(/\s+/g, "-")}`}
                          >
                            <action.icon className="w-3.5 h-3.5 shrink-0" />
                            {action.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {chatMessages.length > 0 && (
                    <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1" data-testid="chat-messages">
                      {chatMessages.map((msg, i) => (
                        <div
                          key={i}
                          className={`text-xs font-mono ${msg.role === "user" ? "text-primary" : "text-foreground"}`}
                          data-testid={`chat-message-${msg.role}-${i}`}
                        >
                          <span className="text-[10px] text-muted-foreground block mb-0.5">
                            {msg.role === "user" ? "$ you >" : "> coach"}
                          </span>
                          <div className={`rounded-md p-3 ${msg.role === "user" ? "bg-primary/10 border border-primary/20" : "bg-muted/50 border border-border"}`}>
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        </div>
                      ))}
                      {chatLoading && (
                        <div className="text-xs font-mono text-muted-foreground" data-testid="chat-loading">
                          <span className="text-[10px] block mb-0.5">&gt; coach</span>
                          <div className="bg-muted/50 border border-border rounded-md p-3">
                            <Loader2 className="w-3.5 h-3.5 animate-spin inline mr-2" />
                            Thinking...
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask about your results or request rewrites..."
                      className="font-mono text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendChatMessage(chatInput);
                        }
                      }}
                      disabled={chatLoading}
                      data-testid="input-coach-chat"
                    />
                    <Button
                      size="icon"
                      onClick={() => sendChatMessage(chatInput)}
                      disabled={chatLoading || !chatInput.trim()}
                      data-testid="button-send-chat"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  {chatMessages.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[10px] font-mono text-muted-foreground"
                      onClick={() => {
                        setChatMessages([]);
                        setChatInput("");
                      }}
                      data-testid="button-reset-chat"
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Reset conversation
                    </Button>
                  )}
                </CardContent>
              </Card>
            </>
          )}

          {!analyzing && !result && (
            <Card>
              <CardContent className="p-12 text-center">
                <FileSearch className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="retro-heading text-xl mb-2">Ready for Analysis</h3>
                <p className="text-xs font-mono text-muted-foreground max-w-sm mx-auto">
                  Paste your text or upload a document to run the AI detection engine.
                  You can review results before deciding to submit.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
